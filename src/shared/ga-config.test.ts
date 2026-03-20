import { describe, it, expect } from 'vitest';
import { GA_CONFIG } from './ga-config';

describe('GA_CONFIG', () => {
  it('measurementId is a non-empty string starting with "G-"', () => {
    expect(typeof GA_CONFIG.measurementId).toBe('string');
    expect(GA_CONFIG.measurementId.length).toBeGreaterThan(0);
    expect(GA_CONFIG.measurementId.startsWith('G-')).toBe(true);
  });

  it('apiSecret is a non-empty string', () => {
    expect(typeof GA_CONFIG.apiSecret).toBe('string');
    expect(GA_CONFIG.apiSecret.length).toBeGreaterThan(0);
  });
});
