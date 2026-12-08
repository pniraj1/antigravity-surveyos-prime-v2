import { describe, it, expect } from 'vitest';
import { getSurveyorHeader } from '../report-utils';
import type { SurveyorProfile } from '@/types/vehicle';

const profile = { name: 'A Surveyor' } as SurveyorProfile;

describe('getSurveyorHeader logo', () => {
  it('prints the logo left of the name when one is uploaded', () => {
    const html = getSurveyorHeader({ ...profile, logoDataUrl: 'data:image/png;base64,AAA' });
    expect(html).toContain('<img src="data:image/png;base64,AAA"');
    expect(html.indexOf('<img')).toBeLessThan(html.indexOf('A Surveyor'));
  });

  it('keeps the current letterhead when there is no logo', () => {
    const html = getSurveyorHeader({ ...profile, logoDataUrl: null });
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<table');
  });
});

describe('letterhead images', () => {
  it('leaves out an image that is not a plain base64 data URL', () => {
    const html = getSurveyorHeader({ ...profile, logoDataUrl: 'x" onerror="alert(1)' });
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('<img');
  });
});
