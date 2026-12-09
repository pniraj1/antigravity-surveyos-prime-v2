import { describe, test, expect } from 'vitest';
import { normalizeVehicleNumber, vehicleNumbersMatch } from '../vehicle';

describe('normalizeVehicleNumber', () => {
  test('keeps plain alphanumeric format uppercase', () => {
    expect(normalizeVehicleNumber('MH18R414')).toBe('MH18R414');
  });

  test('strips dots', () => {
    expect(normalizeVehicleNumber('MH.18.R.414')).toBe('MH18R414');
  });

  test('strips dashes', () => {
    expect(normalizeVehicleNumber('MH-18-R-414')).toBe('MH18R414');
  });

  test('strips spaces', () => {
    expect(normalizeVehicleNumber('MH 18 R 414')).toBe('MH18R414');
  });

  test('strips slashes', () => {
    expect(normalizeVehicleNumber('MH/18/R/414')).toBe('MH18R414');
  });

  test('uppercases lower case characters', () => {
    expect(normalizeVehicleNumber('mh18r414')).toBe('MH18R414');
  });

  test('normalizes BH-series number', () => {
    expect(normalizeVehicleNumber('22 BH 1234 AA')).toBe('22BH1234AA');
  });

  test('strips leading and trailing spaces and tabs', () => {
    expect(normalizeVehicleNumber('\t  MH18R414  \t')).toBe('MH18R414');
  });

  test('normalizes mixed separators and case', () => {
    expect(normalizeVehicleNumber('mh-18.r 414')).toBe('MH18R414');
  });

  test('returns empty string for empty input', () => {
    expect(normalizeVehicleNumber('')).toBe('');
  });
});

describe('vehicleNumbersMatch', () => {
  test('returns true for same vehicle in different formats', () => {
    expect(vehicleNumbersMatch('MH.18.R.414', 'mh-18-r-414')).toBe(true);
  });

  test('returns false for two different vehicles', () => {
    expect(vehicleNumbersMatch('MH18R414', 'MH18R415')).toBe(false);
  });

  test('returns false when one is empty and the other is not', () => {
    expect(vehicleNumbersMatch('', 'MH18R414')).toBe(false);
    expect(vehicleNumbersMatch('MH18R414', '')).toBe(false);
  });

  test('returns true when both are empty', () => {
    // Current behaviour: two empty strings both normalize to "" and compare equal.
    expect(vehicleNumbersMatch('', '')).toBe(true);
  });
});
