import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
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
    const src = readFileSync('src/components/tabs/SpotTab.tsx', 'utf8');
    const block = /<datalist id="spot-components-list">\s*\{\[([\s\S]*?)\]\.map/.exec(src)![1];
    const list = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(list).toEqual([...SPOT_COMPONENTS]);
  });
});
