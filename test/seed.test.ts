import { describe, it, expect } from 'vitest';
import { parseHashSeed, formatHashSeed } from '../src/core/seed';

describe('URL-hash seeding', () => {
  it('parses a valid hash', () => {
    expect(parseHashSeed('#seed=12345&level=2')).toEqual({ seed: 12345, level: 2 });
  });
  it('defaults level to 1', () => {
    expect(parseHashSeed('#seed=42')).toEqual({ seed: 42, level: 1 });
  });
  it('returns null for empty/invalid hash', () => {
    expect(parseHashSeed('')).toBeNull();
    expect(parseHashSeed('#')).toBeNull();
    expect(parseHashSeed('#foo=bar')).toBeNull();
    expect(parseHashSeed('#seed=abc')).toBeNull();
    expect(parseHashSeed('#seed=-5')).toBeNull();
    expect(parseHashSeed('#seed=1&level=0')).toBeNull();
  });
  it('formats and round-trips', () => {
    const h = formatHashSeed(12345, 3);
    expect(h).toBe('#seed=12345&level=3');
    expect(parseHashSeed(h)).toEqual({ seed: 12345, level: 3 });
  });
});
