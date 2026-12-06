import { describe, it, expect, vi } from 'vitest';
import type { ReactElement } from 'react';
import { AllowedModulesControl } from '../AllowedModulesControl';

type El = ReactElement<{ children?: unknown; type?: string; checked?: boolean; onChange?: () => void; onClick?: (e: unknown) => void }>;

// Component has no hooks, so call it and walk the element tree.
function find(node: unknown, pred: (e: El) => boolean, out: El[] = []): El[] {
  if (Array.isArray(node)) node.forEach(n => find(n, pred, out));
  else if (node && typeof node === 'object' && 'props' in node) {
    const e = node as El;
    if (pred(e)) out.push(e);
    find(e.props.children, pred, out);
  }
  return out;
}
const boxes = (t: unknown) => find(t, e => e.props.type === 'checkbox');
const ALL = ['motor', 'engineering', 'fire', 'marine', 'misc', 'invoicing'];

describe('AllowedModulesControl', () => {
  it('undefined shows all ticked', () => {
    const b = boxes(AllowedModulesControl({ value: undefined, onChange: vi.fn() }));
    expect(b).toHaveLength(6);
    expect(b.every(x => x.props.checked)).toBe(true);
  });

  it('unticking Fire sends the other five', () => {
    const onChange = vi.fn();
    boxes(AllowedModulesControl({ value: undefined, onChange }))[2].props.onChange!();
    expect(onChange).toHaveBeenCalledWith(ALL.filter(m => m !== 'fire'));
  });

  it('Reset to all sends null', () => {
    const onChange = vi.fn();
    const t = AllowedModulesControl({ value: ['motor'], onChange });
    find(t, e => (e as { type?: unknown }).type === 'button')[0].props.onClick!({ stopPropagation() {} });
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('ticking the last unticked module sends the full list', () => {
    const onChange = vi.fn();
    const value = ALL.filter(m => m !== 'fire') as never;
    boxes(AllowedModulesControl({ value, onChange }))[2].props.onChange!();
    expect(onChange).toHaveBeenCalledWith(ALL);
  });
});
