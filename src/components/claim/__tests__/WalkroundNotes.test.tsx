import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';

// Server render reads the store's initial state; feed the claim through a plain selector hook instead.
const state = vi.hoisted(() => ({ currentClaim: null as { siteNotes?: string } | null, updateClaim: () => {} }));
vi.mock('@/stores/claim-store', () => ({ useClaimStore: (sel: (s: typeof state) => unknown) => sel(state) }));
import { WalkroundNotes } from '../WalkroundNotes';

describe('WalkroundNotes', () => {
  it('hidden when there are no walk-round notes', () => {
    state.currentClaim = {};
    expect(renderToStaticMarkup(<WalkroundNotes />)).toBe('');
  });
  it('shows the notes editable, labelled not printed, with Clear', () => {
    state.currentClaim = { siteNotes: 'Walk-round 1: bumper torn' };
    const html = renderToStaticMarkup(<WalkroundNotes />);
    expect(html).toContain('Walk-round notes (what was said · not printed)');
    expect(html).toContain('<textarea');
    expect(html).toContain('bumper torn');
    expect(html).toContain('Clear');
  });
});
