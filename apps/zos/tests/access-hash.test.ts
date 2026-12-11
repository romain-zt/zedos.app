import { describe, expect, it } from 'vitest';
import { readTokenFromHash } from '@/lib/zos/access-hash';

describe('Lien magique : lecture du fragment #token', () => {
  it('lit le jeton avec ou sans #', () => {
    expect(readTokenFromHash('#token=abc_123')).toBe('abc_123');
    expect(readTokenFromHash('token=abc_123')).toBe('abc_123');
  });
  it('ignore un fragment vide ou sans jeton', () => {
    expect(readTokenFromHash('')).toBeNull();
    expect(readTokenFromHash('#')).toBeNull();
    expect(readTokenFromHash('#token=')).toBeNull();
    expect(readTokenFromHash('#autre=1')).toBeNull();
  });
});
