import { describe, it, expect } from 'vitest';
import { DEPARTMENTS, isDepartment, availableDepartments } from '../departments';

describe('isDepartment', () => {
  it('accepts known departments and rejects everything else', () => {
    expect(isDepartment('marine')).toBe(true);
    expect(isDepartment('motor')).toBe(false);
    expect(isDepartment(undefined)).toBe(false);
  });
});

describe('availableDepartments', () => {
  it('returns nothing when no departments are enabled', () => {
    expect(availableDepartments(undefined)).toEqual([]);
  });

  it('keeps only enabled departments that are available, in registry order', () => {
    expect(availableDepartments(['fire', 'marine'])).toEqual(['marine']);
  });
});

describe('DEPARTMENTS', () => {
  it('labels marine as Marine', () => {
    expect(DEPARTMENTS.marine.label).toBe('Marine');
  });
});
