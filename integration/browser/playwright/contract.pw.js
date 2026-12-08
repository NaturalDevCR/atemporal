import { expect, test } from '@playwright/test';

test('the default bundle handles dates and a plugin with Temporal absent', async ({ page }) => {
  // Each test gets a fresh browser context. Hide Temporal before any modules run.
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'Temporal', { configurable: true, value: undefined });
  });
  await page.goto('/');

  const result = await page.evaluate(async () => {
    const { default: atemporal, InvalidDateError } = await window.importDefaultAtemporal();
    const { default: weekDay } = await window.importWeekDay();
    atemporal.extend(weekDay);

    const localTime = '2026-11-01T01:30:00';
    const timeZone = 'America/New_York';
    let rejectedOverlap = false;
    try {
      atemporal.parse(localTime, { timeZone });
    } catch (error) {
      if (!(error instanceof InvalidDateError)) throw error;
      rejectedOverlap = true;
    }

    const earlier = atemporal.parse(localTime, { timeZone, disambiguation: 'earlier' });
    const later = atemporal.parse(localTime, { timeZone, disambiguation: 'later' });
    const localDate = atemporal.parse('2026-07-15T02:00:00Z').timeZone(timeZone);
    atemporal.setWeekStartsOn(0);

    return {
      runtime: atemporal.getTemporalInfo(),
      hasGlobalTemporal: typeof globalThis.Temporal !== 'undefined',
      rejectedOverlap,
      earlier: earlier.raw.toInstant().toString(),
      later: later.raw.toInstant().toString(),
      weekdayName: localDate.format({ weekday: 'long' }, 'en-US'),
      weekdayIndex: localDate.weekday(),
    };
  });

  expect(result).toEqual({
    runtime: { environment: 'browser', isNative: false, version: 'polyfill' },
    hasGlobalTemporal: false,
    rejectedOverlap: true,
    earlier: '2026-11-01T05:30:00Z',
    later: '2026-11-01T06:30:00Z',
    weekdayName: 'Tuesday',
    weekdayIndex: 2,
  });
});

test('the default and native entry points detect the browser runtime', async ({ page }) => {
  await page.goto('/');

  const ambient = await page.evaluate(async () => {
    const nativeInstant = globalThis.Temporal?.Instant;
    const { default: atemporal } = await window.importDefaultAtemporal();
    const instant = atemporal.instant('2026-07-15T02:00:00Z');

    return {
      hasNativeTemporal: typeof nativeInstant === 'function',
      runtime: atemporal.getTemporalInfo(),
      usesNativeInstant: typeof nativeInstant === 'function' && instant instanceof nativeInstant,
      instant: instant.toString(),
    };
  });

  const native = () => page.evaluate(async () => {
    const { default: atemporal } = await window.importNativeAtemporal();
    const instant = atemporal.instant('2026-07-15T02:00:00Z');

    return {
      runtime: atemporal.getTemporalInfo(),
      usesNativeInstant: instant instanceof globalThis.Temporal.Instant,
      instant: instant.toString(),
    };
  });

  expect(ambient.instant).toBe('2026-07-15T02:00:00Z');
  if (ambient.hasNativeTemporal) {
    expect(ambient.runtime).toEqual({ environment: 'browser', isNative: true, version: 'native' });
    expect(ambient.usesNativeInstant).toBe(true);
    await expect(native()).resolves.toEqual({
      runtime: ambient.runtime,
      usesNativeInstant: true,
      instant: ambient.instant,
    });
  } else {
    expect(ambient.runtime).toEqual({ environment: 'browser', isNative: false, version: 'polyfill' });
    await expect(native()).rejects.toThrow('atemporal/native requires globalThis.Temporal');
  }
});
