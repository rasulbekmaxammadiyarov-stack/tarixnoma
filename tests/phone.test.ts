import { describe, expect, it } from 'vitest';
import { formatPhone, normalizePhone, phoneDigits } from '@/lib/phone';

describe('phone numbers (+998)', () => {
  it('formats while typing', () => {
    expect(formatPhone('90')).toBe('+998 90');
    expect(formatPhone('901234567')).toBe('+998 90 123 45 67');
    expect(formatPhone('+998 (90) 123-45-67')).toBe('+998 90 123 45 67');
    expect(formatPhone('')).toBe('');
  });
  it('accepts common ways of writing a number', () => {
    for (const v of ['+998901234567', '998901234567', '90 123 45 67', '+998 90 123 45 67', '8901234567']) expect(normalizePhone(v)).toBe('+998901234567');
  });
  it('empty = no phone; incomplete or foreign = invalid', () => {
    expect(normalizePhone('')).toBe('');
    expect(normalizePhone('  ')).toBe('');
    expect(normalizePhone('+998 90 123')).toBeNull();
    expect(normalizePhone('+7 912 345 67 89')).toBeNull();
    expect(phoneDigits('+998 90 123 45 67 89')).toBe('901234567');
  });
});
