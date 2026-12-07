import { describe, it, expect } from 'vitest';
import { placesFor, placeHref, placeLabel, invoicesPlace } from '../places';

describe('invoicesPlace', () => {
  it('department last place gives all', () => expect(invoicesPlace('marine', ['motor', 'marine'])).toBe('all'));
  it('motor with motor gives motor', () => expect(invoicesPlace('motor', ['motor'])).toBe('motor'));
  it('motor without motor gives all', () => expect(invoicesPlace('motor', ['marine'])).toBe('all'));
});

describe('placesFor', () => {
  it('motor first, then enabled departments within rights', () => {
    expect(placesFor(['motor', 'marine', 'invoicing'], ['marine'])).toEqual(['motor', 'marine']);
  });
  it('omits motor without the right', () => {
    expect(placesFor(['marine'], ['marine', 'fire'])).toEqual(['marine']);
  });
  it('motor only', () => {
    expect(placesFor(['motor'], [])).toEqual(['motor']);
  });
  it('adds all first only with 2+ places', () => {
    expect(placesFor(['motor', 'marine'], ['marine'], { withAll: true })).toEqual(['all', 'motor', 'marine']);
    expect(placesFor(['motor'], [], { withAll: true })).toEqual(['motor']);
  });
});

describe('placeHref / placeLabel', () => {
  it('maps places to urls and labels', () => {
    expect(placeHref('fire')).toBe('/w/fire/');
    expect(placeHref('motor')).toBe('/');
    expect(placeHref('all')).toBe('/');
    expect(placeLabel('all')).toBe('All departments');
    expect(placeLabel('motor')).toBe('Motor');
    expect(placeLabel('marine')).toBe('Marine');
  });
});
