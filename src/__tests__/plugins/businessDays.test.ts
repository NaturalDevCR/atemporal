/**
 * @file Unit tests for the Business Days plugin.
 */

import atemporal from "../../index";
import businessDaysPlugin from "../../plugins/businessDays";

// Extend atemporal with the plugin
atemporal.extend(businessDaysPlugin);

describe("Business Days Plugin", () => {
  beforeEach(() => {
    // Reset configuration before each test
    atemporal.setBusinessDaysConfig({
      holidays: [],
      weekendDays: [6, 7], // Sat, Sun default
    });
  });

  test("isWeekend check", () => {
    const saturday = atemporal("2023-01-07"); // Saturday
    const sunday = atemporal("2023-01-08"); // Sunday
    const monday = atemporal("2023-01-09"); // Monday

    expect(saturday.isWeekend()).toBe(true);
    expect(sunday.isWeekend()).toBe(true);
    expect(monday.isWeekend()).toBe(false);
  });

  test("isBusinessDay check (default weekends)", () => {
    const friday = atemporal("2023-01-06");
    const saturday = atemporal("2023-01-07");

    expect(friday.isBusinessDay()).toBe(true);
    expect(saturday.isBusinessDay()).toBe(false);
  });

  test("isBusinessDay with custom weekends", () => {
    atemporal.setBusinessDaysConfig({
      weekendDays: [5, 6], // Friday, Saturday weekend
    });

    const thursday = atemporal("2023-01-05"); // Thu
    const friday = atemporal("2023-01-06"); // Fri
    const sunday = atemporal("2023-01-08"); // Sun

    expect(thursday.isBusinessDay()).toBe(true);
    expect(friday.isBusinessDay()).toBe(false);
    expect(sunday.isBusinessDay()).toBe(true);
  });

  test("isHoliday check", () => {
    atemporal.setBusinessDaysConfig({
      holidays: ["2023-12-25"],
    });

    const xmas = atemporal("2023-12-25");
    const boxingDay = atemporal("2023-12-26");

    expect(xmas.isHoliday()).toBe(true);
    expect(xmas.isBusinessDay()).toBe(false);
    expect(boxingDay.isHoliday()).toBe(false);
  });

  test("addBusinessDays simple", () => {
    // Monday + 2 business days = Wednesday
    const monday = atemporal("2023-01-02");
    const result = monday.addBusinessDays(2);
    expect(result.format("YYYY-MM-DD")).toBe("2023-01-04");
  });

  test("addBusinessDays skipping weekend", () => {
    // Friday + 1 business day = Monday (skips Sat, Sun)
    const friday = atemporal("2023-01-06");
    const result = friday.addBusinessDays(1);
    expect(result.format("YYYY-MM-DD")).toBe("2023-01-09");
  });

  test("addBusinessDays skipping holiday", () => {
    atemporal.setBusinessDaysConfig({
      holidays: ["2023-01-09"], // Monday is holiday
    });

    // Friday + 1 business day = Tuesday (skips Sat, Sun, Mon)
    const friday = atemporal("2023-01-06");
    const result = friday.addBusinessDays(1);
    expect(result.format("YYYY-MM-DD")).toBe("2023-01-10");
  });

  test("subtractBusinessDays", () => {
    // Monday - 1 business day = Friday
    const monday = atemporal("2023-01-09");
    const result = monday.subtractBusinessDays(1);
    expect(result.format("YYYY-MM-DD")).toBe("2023-01-06");
  });

  test("nextBusinessDay", () => {
    const friday = atemporal("2023-01-06");
    const next = friday.nextBusinessDay();
    expect(next.format("YYYY-MM-DD")).toBe("2023-01-09"); // Monday
  });

  test("nextBusinessDay with holiday", () => {
    atemporal.setBusinessDaysConfig({
      holidays: ["2023-01-09"], // Monday is holiday
    });
    const friday = atemporal("2023-01-06");
    const next = friday.nextBusinessDay();
    expect(next.format("YYYY-MM-DD")).toBe("2023-01-10"); // Tuesday
  });

  test("addBusinessDays(0) returns clone", () => {
    const date = atemporal("2023-01-01");
    const result = date.addBusinessDays(0);
    expect(result).not.toBe(date); // new instance
    expect(result.isSame(date)).toBe(true);
  });

  test("rejects an invalid workweek without replacing the current configuration", () => {
    expect(() => atemporal.setBusinessDaysConfig({
      holidays: ["2023-01-09"],
      weekendDays: [1, 2, 3, 4, 5, 6, 7],
    })).toThrow(RangeError);
    expect(() => atemporal.setBusinessDaysConfig({ weekendDays: [0] })).toThrow(RangeError);
    expect(atemporal("2023-01-06").nextBusinessDay().format("YYYY-MM-DD")).toBe("2023-01-09");
  });

  test("copies the weekend configuration and rejects invalid day counts", () => {
    const weekendDays = [6, 7];
    atemporal.setBusinessDaysConfig({ weekendDays });
    weekendDays.push(1, 2, 3, 4, 5);
    const friday = atemporal("2023-01-06");
    expect(friday.nextBusinessDay().format("YYYY-MM-DD")).toBe("2023-01-09");
    for (const days of [Infinity, NaN, 1.5]) {
      expect(() => friday.addBusinessDays(days)).toThrow(RangeError);
    }
  });

  test("skips Apia's missing Friday in either direction", () => {
    const saturday = atemporal("2011-12-31T10:00:00", "Pacific/Apia");
    expect(saturday.subtractBusinessDays(1).toString()).toBe("2011-12-29T10:00:00-10:00");
    atemporal.setBusinessDaysConfig({ weekendDays: [] });
    const previous = saturday.previousBusinessDay();
    expect(previous.day).toBe(29);
    expect(previous.nextBusinessDay().raw.equals(saturday.raw)).toBe(true);
  });

  test("keeps the original local clock when an intermediate weekend has a DST gap", () => {
    const friday = atemporal("2026-03-06T02:30:00", "America/New_York");
    const monday = friday.nextBusinessDay();
    expect(monday.toString()).toBe("2026-03-09T02:30:00-04:00");
    expect(monday.previousBusinessDay().raw.equals(friday.raw)).toBe(true);
  });

  test("skips holidays and custom weekends when looking backwards", () => {
    atemporal.setBusinessDaysConfig({ weekendDays: [5, 6], holidays: ["2026-01-01"] });
    const sunday = atemporal("2026-01-04T09:30:00", "Asia/Tokyo");
    expect(sunday.previousBusinessDay().toString()).toBe("2025-12-31T09:30:00+09:00");
    expect(atemporal("invalid").previousBusinessDay().isValid()).toBe(false);
  });
});
