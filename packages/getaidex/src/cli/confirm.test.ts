import { describe, expect, it } from 'vitest';
import { parseConfirmation } from './confirm.js';

describe('parseConfirmation', () => {
  it.each(['y', 'Y', 'yes', 'YES', 'Yes', ' y ', ' yes '])('treats %j as confirmed', (input) => {
    expect(parseConfirmation(input)).toBe(true);
  });

  it.each(['n', 'N', 'no', '', ' ', 'yesplease', 'ye', 'maybe', '1', 'true'])(
    'treats %j as not confirmed (default is no)',
    (input) => {
      expect(parseConfirmation(input)).toBe(false);
    }
  );

  it('treats a bare Enter (empty string) as not confirmed', () => {
    expect(parseConfirmation('')).toBe(false);
  });
});
