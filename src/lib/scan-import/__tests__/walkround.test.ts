import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { NOTES_ALLOW_LIST } from '../notes';
import { SPOT_COMPONENTS, VALUATION_CONDITIONS, VALUATION_PARTS, appendTranscript, applySpokenDamage, buildWalkroundPrompt, parseWalkround, planRecording, planSpokenDamage, secondsAt, walkroundAsNotes } from '../walkround';
import type { SpokenDamage } from '../walkround';
import { createBlankClaim } from '@/types';
import type { ClaimData } from '@/types';

describe('walkround', () => {
  it('keeps allowed fields and moves unknown paths to unmapped', () => {
    const w = parseWalkround(JSON.stringify({ transcript: 't', fields: [
      { path: 'vehicle.odometer', value: '45320', evidence: 'forty five three twenty', at: '00:12' },
      { path: 'insured.name', value: 'Ramesh', evidence: 'insured Ramesh', at: '00:20' }],
      damageRows: [], partRows: [], unmapped: [] }));
    expect(w.fields.map((f) => f.path)).toEqual(['vehicle.odometer']);
    expect(w.unmapped).toEqual([{ text: 'insured Ramesh', at: '00:20' }]);
  });
  it('unknown component becomes a pick with candidates from the list', () => {
    const w = parseWalkround(JSON.stringify({ fields: [], damageRows: [
      { component: 'Bumper', candidates: ['BODY PANELS', 'NOT A PART'], damage: 'bracket broken', evidence: 'e', at: '01:40' }] }));
    expect(w.damageRows[0]).toMatchObject({ component: '', candidates: ['BODY PANELS'] });
  });
  it('normalises component case to the list spelling', () => {
    const w = parseWalkround(JSON.stringify({ damageRows: [{ component: 'body panels', damage: 'dent', evidence: '', at: '' }] }));
    expect(w.damageRows[0].component).toBe('BODY PANELS');
  });
  it('drops damage rows without text, keeps max 2 candidates, tolerates missing arrays', () => {
    const w = parseWalkround(JSON.stringify({ damageRows: [
      { component: 'x', damage: '  ', evidence: '', at: '' },
      { component: '', candidates: ['BODY PANELS', 'INTERIOR', 'FUEL SYSTEM'], damage: 'd', evidence: '', at: '' }] }));
    expect(w.damageRows).toHaveLength(1);
    expect(w.damageRows[0].candidates).toEqual(['BODY PANELS', 'INTERIOR']);
    expect(w.fields).toEqual([]);
    expect(w.partRows).toEqual([]);
  });
  it('accepts fenced JSON and throws on prose', () => {
    expect(parseWalkround('```json\n{"transcript":"x"}\n```').transcript).toBe('x');
    expect(() => parseWalkround('Sorry, I could not hear')).toThrow();
  });
  it('buckets fields into the planNotes shape', () => {
    const { notes, evidence } = walkroundAsNotes({ transcript: '', damageRows: [], unmapped: [],
      fields: [{ path: 'feeBill.tollCharges', value: '270', evidence: 'toll 270', at: '03:01' }],
      partRows: [{ component: 'Bodyshell', condition: 'Good', evidence: '', at: '' }] });
    expect(notes).toEqual({ spot: {}, valuation: {}, feeBill: { 'feeBill.tollCharges': '270' }, valuationPartRows: [{ component: 'Bodyshell', condition: 'Good' }] });
    expect(evidence['feeBill.tollCharges']).toEqual({ evidence: 'toll 270', at: '03:01' });
  });
  it('document fields keep status/detail and evidence under sub-keys', () => {
    const { notes, evidence } = walkroundAsNotes({ transcript: '', damageRows: [], unmapped: [], partRows: [],
      fields: [{ path: 'documentVerification.rc', value: { status: 'YES', detail: 'MH12' }, evidence: 'RC seen', at: '00:30' }] });
    expect(notes.spot).toEqual({ 'documentVerification.rc': { status: 'YES', detail: 'MH12' } });
    expect(evidence['documentVerification.rc.status']).toEqual({ evidence: 'RC seen', at: '00:30' });
    expect(evidence['documentVerification.rc.detail']).toEqual({ evidence: 'RC seen', at: '00:30' });
  });
  it('prompt lists every allowed path and every component', () => {
    const p = buildWalkroundPrompt();
    for (const path of Object.keys(NOTES_ALLOW_LIST)) expect(p).toContain(path);
    for (const c of SPOT_COMPONENTS) expect(p).toContain(c);
  });
  it('SPOT_COMPONENTS matches the SpotTab datalist (Scan drift test reads that literal)', () => {
    const src = readFileSync(path.resolve(__dirname, '../../../components/tabs/SpotTab.tsx'), 'utf8');
    const block = /<datalist id="spot-components-list">\s*\{\[([\s\S]*?)\]\.map/.exec(src)![1];
    const list = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(list).toEqual([...SPOT_COMPONENTS]);
  });
  it('shape must match the field kind', () => {
    const w = parseWalkround(JSON.stringify({ fields: [
      { path: 'documentVerification.rc', value: 'seen, MH12', evidence: 'rc', at: '00:01' },
      { path: 'accident.placeOfAccident', value: { status: 'YES', detail: 'x' }, evidence: 'at the toll', at: '00:02' },
      { path: 'accident.placeOfSurvey', value: { status: 'YES', detail: 'x' }, evidence: '', at: '00:03' }] }));
    expect(w.fields).toEqual([{ path: 'documentVerification.rc', value: { status: '', detail: 'seen, MH12' }, evidence: 'rc', at: '00:01' }]);
    expect(w.unmapped).toEqual([{ text: 'at the toll', at: '00:02' }, { text: '{"status":"YES","detail":"x"}', at: '00:03' }]);
  });
  it('damage row without text goes to unmapped', () => {
    const w = parseWalkround(JSON.stringify({ damageRows: [{ component: 'BODY PANELS', damage: '', evidence: 'something about panel', at: '02:00' }] }));
    expect(w.damageRows).toEqual([]);
    expect(w.unmapped).toEqual([{ text: 'something about panel', at: '02:00' }]);
  });
  it('prompt carries format hints and the transcript ruling', () => {
    const p = buildWalkroundPrompt();
    expect(p).toContain('feeBill.includeGST (Include GST @ 18%) - yes or no');
    expect(p).toContain('spotDetails.reportDate (Date of Report) - format YYYY-MM-DD');
    expect(p).toContain('spotDetails.surveyDatetime (Date & Time of Survey) - format YYYY-MM-DDTHH:mm');
    expect(p).toContain('stays verbatim');
  });
  it('valuation parts and conditions match ValuationTab (copied lists)', () => {
    const src = readFileSync(path.resolve(__dirname, '../../../components/tabs/ValuationTab.tsx'), 'utf8');
    const grab = (name: string) => {
      const m = new RegExp('const ' + name + String.raw` = \[([\s\S]*?)\];`).exec(src)![1];
      return [...m.matchAll(/'([^']+)'/g)].map((x) => x[1]);
    };
    expect([...VALUATION_CONDITIONS]).toEqual(grab('CONDITION_OPTIONS'));
    expect([...VALUATION_PARTS]).toEqual(grab('PART_PRESETS'));
  });
});

describe('spoken damage plan', () => {
  const claim = (rows: { id: string; component: string; damage: string }[]) => ({ ...createBlankClaim('spot', 'private'), spotDamageRows: rows }) as ClaimData;
  const s = (component: string, damage: string): SpokenDamage => ({ component, damage, candidates: [], evidence: '', at: '' });

  it('new component is added, existing component merges', () => {
    const p = planSpokenDamage(claim([{ id: 'r1', component: 'BODY PANELS', damage: 'bumper dented' }]),
      [s('BODY PANELS', 'bumper cracked - replace'), s('COOLING SYSTEM', 'radiator leaking')]);
    expect(p.add.map((r) => r.component)).toEqual(['COOLING SYSTEM']);
    expect(p.merge).toEqual([{ rowId: 'r1', current: 'bumper dented', spoken: s('BODY PANELS', 'bumper cracked - replace') }]);
  });
  it('default choice joins text with "; "', () => {
    const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'bumper dented' }]);
    const out = applySpokenDamage(c, planSpokenDamage(c, [s('BODY PANELS', 'bumper cracked')]), {}, (i) => `n${i}`);
    expect(out.spotDamageRows).toEqual([{ id: 'r1', component: 'BODY PANELS', damage: 'bumper dented; bumper cracked' }]);
  });
  it('new and skip choices', () => {
    const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'x' }]);
    const p = planSpokenDamage(c, [s('BODY PANELS', 'y')]);
    expect(applySpokenDamage(c, p, { merge: { 0: 'new' } }, (i) => `n${i}`).spotDamageRows).toHaveLength(2);
    expect(applySpokenDamage(c, p, { merge: { 0: 'skip' } })).toEqual({});
  });
  it('exact repeat is dropped', () => {
    expect(planSpokenDamage(claim([{ id: 'r1', component: 'BODY PANELS', damage: 'Dent ' }]), [s('body panels', 'dent')]))
      .toEqual({ add: [], merge: [], pick: [] });
  });
  it('two rows of one component merge into the first only', () => {
    const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'a' }, { id: 'r2', component: 'BODY PANELS', damage: 'b' }]);
    expect(planSpokenDamage(c, [s('BODY PANELS', 'c')]).merge[0].rowId).toBe('r1');
  });
  it('two spoken rows for one existing row apply in order', () => {
    const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'a' }]);
    const out = applySpokenDamage(c, planSpokenDamage(c, [s('BODY PANELS', 'b'), s('BODY PANELS', 'c')]), {});
    expect(out.spotDamageRows).toEqual([{ id: 'r1', component: 'BODY PANELS', damage: 'a; b; c' }]);
  });
  it('unpicked rows are not added; picked rows are', () => {
    const c = claim([]);
    const p = planSpokenDamage(c, [s('', 'bracket broken')]);
    expect(applySpokenDamage(c, p, {})).toEqual({});
    expect(applySpokenDamage(c, p, { pick: { 0: 'BODY PANELS' } }, (i) => `n${i}`).spotDamageRows)
      .toEqual([{ id: 'n0', component: 'BODY PANELS', damage: 'bracket broken' }]);
  });
  it('a picked repeat is not joined twice', () => {
    const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'dent; scratch' }]);
    const p = planSpokenDamage(c, [s('', 'Dent'), s('', 'dent')]);
    expect(applySpokenDamage(c, p, { pick: { 0: 'BODY PANELS', 1: 'BODY PANELS' } })).toEqual({});
  });
  it('a picked row joins an existing row', () => {
    const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'a' }]);
    const p = planSpokenDamage(c, [s('', 'b')]);
    expect(applySpokenDamage(c, p, { pick: { 0: 'body panels' } }).spotDamageRows).toEqual([{ id: 'r1', component: 'BODY PANELS', damage: 'a; b' }]);
  });
  it('two new-component rows become one row', () => {
    const c = claim([]);
    const out = applySpokenDamage(c, planSpokenDamage(c, [s('INTERIOR', 'a'), s('INTERIOR', 'b')]), {}, (i) => `n${i}`);
    expect(out.spotDamageRows).toEqual([{ id: 'n0', component: 'INTERIOR', damage: 'a; b' }]);
  });
  it('choices are per spoken row', () => {
    const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: 'x' }]);
    const p = planSpokenDamage(c, [s('BODY PANELS', 'y'), s('BODY PANELS', 'z')]);
    const out = applySpokenDamage(c, p, { merge: { 1: 'new' } }, (i) => `n${i}`);
    expect(out.spotDamageRows).toEqual([{ id: 'r1', component: 'BODY PANELS', damage: 'x; y' }, { id: 'n0', component: 'BODY PANELS', damage: 'z' }]);
  });
  it('blank existing damage is replaced, not joined', () => {
    const c = claim([{ id: 'r1', component: 'BODY PANELS', damage: '  ' }]);
    expect(applySpokenDamage(c, planSpokenDamage(c, [s('BODY PANELS', 'a')]), {}).spotDamageRows?.[0].damage).toBe('a');
  });
  it('appends transcript under a heading', () => {
    expect(appendTranscript('', 1, '2026-11-27', 'hello')).toBe('Walk-round 1 · 2026-11-27\nhello');
    expect(appendTranscript('old', 2, '2026-11-27', 'hi')).toBe('old\n\nWalk-round 2 · 2026-11-27\nhi');
  });
});

describe('planRecording', () => {
  it('typed wins: a spoken value that disagrees with the claim is a differ, never a fill', () => {
    const blank = createBlankClaim('spot', 'private');
    const c = { ...blank, vehicle: { ...blank.vehicle, odometer: '45210' } } as ClaimData;
    const p = planRecording(c, { transcript: 't', damageRows: [], partRows: [], unmapped: [],
      fields: [{ path: 'vehicle.odometer', value: '45320', evidence: 'forty five three twenty', at: '00:12' }] });
    expect(p.notes.fill).toEqual([]);
    expect(p.notes.differ[0]).toMatchObject({ key: 'vehicle.odometer', prime: '45210', phone: '45320' });
    expect(p.evidence['vehicle.odometer']).toEqual({ evidence: 'forty five three twenty', at: '00:12' });
  });
});

describe('secondsAt', () => {
  it('reads m:ss, mm:ss and h:mm:ss; anything else is null', () => {
    expect(secondsAt('01:40')).toBe(100);
    expect(secondsAt(' 2:05 ')).toBe(125);
    expect(secondsAt('1:02:03')).toBe(3723);
    for (const bad of ['', 'about a minute', '1:75', '12', '1:2', '-1:00']) expect(secondsAt(bad)).toBeNull();
  });
});
