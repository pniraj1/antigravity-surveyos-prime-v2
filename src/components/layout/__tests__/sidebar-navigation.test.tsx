import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const rightsState = vi.hoisted(() => ({ modules: ['motor', 'marine', 'fire', 'invoicing'] as string[] }));
vi.mock('@/hooks/useRights', () => ({ useRights: () => ({ modules: rightsState.modules, seesEarnings: true, invoicing: true }) }));

import { NAV_ITEMS, Sidebar } from '../sidebar';

beforeEach(() => { rightsState.modules = ['motor', 'marine', 'fire', 'invoicing']; });

describe('Sidebar Navigation Items', () => {
  it('defines tooltip and subtitle for cloud-vault and recovered-claims', () => {
    expect(NAV_ITEMS).toBeDefined();

    const cloudVault = NAV_ITEMS.find((item) => item.id === 'cloud-vault');
    const recovered = NAV_ITEMS.find((item) => item.id === 'recovered-claims');

    expect(cloudVault).toBeDefined();
    expect(cloudVault?.label).toBe('Cloud Vault');
    expect(cloudVault?.subtitle).toBe('Cloud Text Sync');
    expect(cloudVault?.tooltip).toBe(
      'View, download, or restore claim text synced to your SurveyOS cloud account'
    );
    expect(cloudVault?.tooltip).toContain('SurveyOS cloud account');

    expect(recovered).toBeDefined();
    expect(recovered?.label).toBe('Recovered');
    expect(recovered?.subtitle).toBe('Emergency Cache');
    expect(recovered?.tooltip).toBe(
      'Local emergency cache — find autosaved claims if browser closed unexpectedly'
    );
    expect(recovered?.tooltip?.toLowerCase()).toContain('emergency cache');
  });

  it('renders subtitles and tooltips in Sidebar navigation', () => {
    const html = renderToStaticMarkup(<Sidebar />);

    // Renders subtitle badges/text for both items
    expect(html).toContain('Cloud Text Sync');
    expect(html).toContain('Emergency Cache');

    // Renders helper tooltips in button title attributes for immediate hover help
    expect(html).toContain('title="View, download, or restore claim text synced to your SurveyOS cloud account"');
    expect(html).toContain('title="Local emergency cache — find autosaved claims if browser closed unexpectedly"');
  });

  it('labels the dashboard item Claims and the fees item Fee bill', () => {
    const html = renderToStaticMarkup(<Sidebar />);
    expect(html).toContain('Claims');
    expect(html).toContain('Fee bill');
    expect(html).not.toContain('Survey Fees Bill');
    expect(NAV_ITEMS.find((i) => i.id === 'dashboard')?.label).toBe('Claims');
    expect(NAV_ITEMS.find((i) => i.id === 'fees')?.label).toBe('Fee bill');
  });

  it('shows a FIRM group label above Claims', () => {
    const html = renderToStaticMarkup(<Sidebar />);
    expect(html).toContain('FIRM');
    expect(html.indexOf('FIRM')).toBeLessThan(html.indexOf('>Claims<'));
  });

  it('no motor: no motor steps or quick actions', () => {
    rightsState.modules = ['marine', 'fire'];
    const html = renderToStaticMarkup(<Sidebar />);
    for (const t of ['New claim', 'Documents', 'Report Center', 'Payment Reconciliation']) expect(html).not.toContain(t);
    expect(html).toContain('Claims');
    expect(html).toContain('Profile');
  });

  it('motor user sees the motor steps', () => {
    const html = renderToStaticMarkup(<Sidebar />);
    for (const t of ['New claim', 'Documents', 'Report Center', 'Payment Reconciliation']) expect(html).toContain(t);
  });
});
