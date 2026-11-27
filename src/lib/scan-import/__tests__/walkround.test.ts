import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { NOTES_ALLOW_LIST } from '../notes';
import { SPOT_COMPONENTS, buildWalkroundPrompt, parseWalkround, walkroundAsNotes } from '../walkround';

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
    const p = buildWalkroundPrompt();
    for (const c of grab('CONDITION_OPTIONS')) expect(p).toContain(c);
    for (const c of grab('PART_PRESETS')) expect(p).toContain(`- ${c}`);
    expect(grab('PART_PRESETS')).toHaveLength(10);
  });
});
