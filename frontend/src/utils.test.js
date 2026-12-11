import { formatEventDate, isDark, safeLink, toLocalInput, fromLocalInput } from './utils';

test('formats the event date in UTC without shifting the day', () => {
  const text = formatEventDate('2027-03-15T00:00:00.000Z');
  expect(text).toContain('15');
  expect(text).toContain('2027');
});

test('isDark picks readable text colours', () => {
  expect(isDark('#000000')).toBe(true);
  expect(isDark('#ffffff')).toBe(false);
});

test('safeLink blocks non-http links', () => {
  expect(safeLink('https://example.com')).toBe('https://example.com');
  expect(safeLink('javascript:alert(1)')).toBeUndefined();
  expect(safeLink('')).toBeUndefined();
});

test('datetime-local conversion round-trips', () => {
  expect(toLocalInput(fromLocalInput('2027-03-15T10:30'))).toBe('2027-03-15T10:30');
});