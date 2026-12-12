// No jsdom here on purpose: with no window DOMPurify cannot clean, so nothing may pass through as markup.
import { describe, it, expect } from 'vitest';
import DOMPurify from 'dompurify';
import { cleanHtml } from '../rich-text';

describe('cleanHtml without a DOM', () => {
  it('fails closed to escaped text', () => {
    expect(DOMPurify.isSupported).toBe(false);
    expect(cleanHtml('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
  });
});
