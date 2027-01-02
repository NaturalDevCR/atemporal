import atemporal from '../../index';
import { Temporal } from '../../core/temporal-api';
import { ParseCoordinator } from '../../core/parsing/parse-coordinator';
import type { DateInput } from '../../types';
import type { TemporalInput } from '../../types/enhanced-types';

describe('synchronous parsing runtime contract', () => {
  afterEach(() => {
    atemporal.resetDiagnostics();
    atemporal.setDefaultTimeZone('UTC');
  });

  const epoch = Date.parse('2026-07-15T10:00:00Z');
  const cases: Array<[string, DateInput & TemporalInput, string]> = [
    ['ISO milliseconds', '2026-07-15T10:00:00.123Z', '2026-07-15T10:00:00.123[UTC]'],
    ['Temporal nanoseconds', Temporal.ZonedDateTime.from('2026-07-15T10:00:00.123456789[UTC]'), '2026-07-15T10:00:00.123456789[UTC]'],
    ['JavaScript Date', new Date(epoch), '2026-07-15T10:00:00[UTC]'],
    ['epoch milliseconds', epoch, '2026-07-15T10:00:00[UTC]'],
    ['Firebase nanoseconds', { seconds: epoch / 1000, nanoseconds: 123456789, toDate: () => new Date(epoch) }, '2026-07-15T10:00:00.123456789[UTC]'],
    ['annotated calendar', Temporal.ZonedDateTime.from('2026-07-15T10:00:00[UTC][u-ca=hebrew]'), '2026-07-15T10:00:00[UTC][u-ca=hebrew]'],
    ['DST offset', Temporal.ZonedDateTime.from('2026-11-01T01:30:00-04:00[America/New_York]'), '2026-11-01T01:30:00-04:00[America/New_York]'],
  ];

  test.each(cases)('preserves %s across the factory and standalone coordinator', (_name, input, expected) => {
    const standalone = new ParseCoordinator({ enableDetailedMetrics: false });
    const expectedValue = Temporal.ZonedDateTime.from(expected);
    const options = { timeZone: expectedValue.timeZoneId };
    const result = standalone.getParseEngine().parse(input, options);

    expect(result.success).toBe(true);
    expect(result.data?.toString()).toBe(expectedValue.toString());
    expect(atemporal(input, expectedValue.timeZoneId).raw.toString()).toBe(expectedValue.toString());
  });

  test.each([
    '2026-07-15T10:00:00.123456789Z',
    '2026-07-15T10:00:00[UTC][u-ca=hebrew]',
    '2026-11-01T01:30:00-04:00[America/New_York]',
  ])('strict parsing preserves precision, calendar, and zone for %s', (input) => {
    const expected = input.endsWith('Z') ? Temporal.Instant.from(input).toZonedDateTimeISO('UTC')
      : Temporal.ZonedDateTime.from(input);
    expect(atemporal.parse(input).raw.toString()).toBe(expected.toString());
  });

  test('construction and public diagnostics share cache counters and resets', () => {
    atemporal.resetDiagnostics();
    atemporal.setDefaultTimeZone('America/Costa_Rica');
    const input = '2026-07-15T10:00:00Z';

    atemporal(input);
    atemporal(input);
    const cached = atemporal.getDiagnostics().caches.parsing;
    expect(cached.totalParses).toBe(2);
    expect(cached.cachedParses).toBe(1);

    atemporal.clearCaches();
    atemporal(input);
    const cleared = atemporal.getDiagnostics().caches.parsing;
    expect(cleared.totalParses).toBe(3);
    expect(cleared.cachedParses).toBe(1);

    atemporal.resetDiagnostics();
    expect(atemporal.getDiagnostics().caches.parsing).toMatchObject({ totalParses: 0, cachedParses: 0 });
    expect(atemporal().timeZoneId).toBe('America/Costa_Rica');
  });
});

describe('calendar inputs in the compatibility factory', () => {
  test.each([
    '2025-02-29', '1900-02-29T12:00:00Z', '2026-04-31', '2026-04-31T10:00:00Z',
    '2026-01-01T12:00:00+24:00', '2026-01-01T12:00:00+01:80',
    '2026-07-15T10:00:00+02:00[America/New_York]', '2026-07-15T10:00:00[Not/AZone]',
    '2026-01-01T14:15:00.1234567890Z', '2026-01-01T12:00:00Zjunk', '2026-04-31junk',
  ])('does not normalize %s into another date or an epoch timestamp', (input) => {
    expect(atemporal(input).isValid()).toBe(false);
  });

  test.each([
    '2000-02-29T09:30Z', '2026-07-15T12:30:45.1Z', '2026-07-15T12:30:45.123456789Z',
    '2026-11-01T01:30:00-04:00[America/New_York]',
    '2026-11-01T01:30:00-05:00[America/New_York]',
    '2026-07-15T12:30:00[Asia/Tokyo][u-ca=hebrew]',
  ])('retains precision and zone for %s, including a cached read', (input) => {
    const expected = atemporal.parse(input).raw;
    expect(atemporal(input).raw.equals(expected)).toBe(true);
    expect(atemporal(input).raw.equals(expected)).toBe(true);
    expect(atemporal(input, 'Europe/Paris').raw.epochNanoseconds).toBe(expected.epochNanoseconds);
  });

  test('uses the requested zone for local times with minute precision', () => {
    expect(atemporal('2026-07-15T09:30[u-ca=hebrew]', 'Asia/Tokyo').raw.calendarId).toBe('hebrew');
    expect(atemporal('2026-07-15T09:30', 'Asia/Tokyo').toISOString()).toBe('2026-07-15T00:30:00.000Z');
  });

  test('re-evaluates relative and time-only inputs at local midnight across DST', () => {
    const zone = 'America/New_York';
    jest.useFakeTimers({ now: Date.parse('2026-03-08T04:59:59Z') });
    try {
      expect(atemporal('Today', zone).toString()).toBe('2026-03-07T00:00:00-05:00');
      expect(atemporal('09:30', zone).day).toBe(7);
      expect(atemporal('9:30', zone).toString()).toBe('2026-03-07T09:30:00-05:00');
      jest.advanceTimersByTime(2000);
      expect(atemporal('Today', zone).toString()).toBe('2026-03-08T00:00:00-05:00');
      expect(atemporal('09:30', zone).day).toBe(8);
      expect(atemporal('tomorrow', zone).toString()).toBe('2026-03-09T00:00:00-04:00');
      expect(atemporal('yesterday', zone).toString()).toBe('2026-03-07T00:00:00-05:00');
    } finally {
      jest.useRealTimers();
    }
  });
});
