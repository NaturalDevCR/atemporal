/**
 * @file Unit tests for the Time Slots plugin.
 */

import atemporal from "../../index";
import timeSlotsPlugin from "../../plugins/timeSlots";

// Extend atemporal with the plugin
atemporal.extend(timeSlotsPlugin);

describe("Time Slots Plugin", () => {
  test("finds simple gap", () => {
    // Range: 09:00 - 12:00
    // Busy: 10:00 - 11:00
    // Duration: 1 hour
    // Expected: 09:00, 11:00
    const slots = atemporal.findAvailableSlots({
      range: { start: "2023-01-01T09:00:00", end: "2023-01-01T12:00:00" },
      duration: { hours: 1 },
      busySlots: [{ start: "2023-01-01T10:00:00", end: "2023-01-01T11:00:00" }],
    });

    expect(slots.length).toBe(2);
    expect(slots[0].format("HH:mm")).toBe("09:00");
    expect(slots[1].format("HH:mm")).toBe("11:00");
  });

  test("respects interval", () => {
    // Range: 09:00 - 10:00
    // Busy: None
    // Duration: 30 min
    // Interval: 15 min
    // Expected: 09:00, 09:15, 09:30 (09:45 would end at 10:15 > 10:00)
    const slots = atemporal.findAvailableSlots({
      range: { start: "2023-01-01T09:00:00", end: "2023-01-01T10:00:00" },
      duration: { minutes: 30 },
      interval: { minutes: 15 },
      busySlots: [],
    });

    expect(slots.length).toBe(3);
    expect(slots[0].format("HH:mm")).toBe("09:00");
    expect(slots[1].format("HH:mm")).toBe("09:15");
    expect(slots[2].format("HH:mm")).toBe("09:30");
  });

  test("merges overlapping busy slots", () => {
    // Range: 09:00 - 12:00
    // Busy 1: 09:30 - 10:30
    // Busy 2: 10:00 - 11:00  (Overlaps with 1, effective block is 09:30 - 11:00)
    // Duration: 1 hour
    // Slots:
    // 09:00 (ends 10:00) -> CONFLICT (Busy starts 09:30)
    // ...
    // 11:00 (ends 12:00) -> FREE
    const slots = atemporal.findAvailableSlots({
      range: { start: "2023-01-01T09:00:00", end: "2023-01-01T12:00:00" },
      duration: { hours: 1 },
      busySlots: [
        { start: "2023-01-01T09:30:00", end: "2023-01-01T10:30:00" },
        { start: "2023-01-01T10:00:00", end: "2023-01-01T11:00:00" },
      ],
    });

    expect(slots.length).toBe(1);
    expect(slots[0].format("HH:mm")).toBe("11:00");
  });

  test("handles touching slots correctly", () => {
    // Range: 09:00 - 11:00
    // Busy: 10:00 - 10:30
    // Duration: 1 hour
    // 09:00 - 10:00 -> FREE (Valid, ends exactly when busy starts)
    // 10:00 - 11:00 -> CONFLICT (Starts when busy starts)
    // ...
    // 10:30 - 11:30 -> Out of range
    // Only 09:00 is valid? Wait.
    // If busy is 10:00-10:30.
    // Slot 09:00-10:00. End(10:00) > BusyStart(10:00) is FALSE. No overlap.
    // Slot 10:00-11:00. Start(10:00) < BusyEnd(10:30) is TRUE. Overlap.

    const slots = atemporal.findAvailableSlots({
      range: { start: "2023-01-01T09:00:00", end: "2023-01-01T11:00:00" },
      duration: { hours: 1 },
      busySlots: [{ start: "2023-01-01T10:00:00", end: "2023-01-01T10:30:00" }],
    });

    expect(slots.length).toBe(1);
    expect(slots[0].format("HH:mm")).toBe("09:00");
  });

  test("returns empty if duration > range", () => {
    const slots = atemporal.findAvailableSlots({
      range: { start: "2023-01-01T09:00:00", end: "2023-01-01T09:30:00" },
      duration: { hours: 1 },
      busySlots: [],
    });
    expect(slots.length).toBe(0);
  });

  test.each([0, -1])("rejects an interval of %i minutes", (minutes) => {
    expect(() => atemporal.findAvailableSlots({
      range: { start: "2023-01-01T09:00:00", end: "2023-01-01T10:00:00" },
      duration: { minutes: 30 },
      interval: { minutes },
      busySlots: [],
    })).toThrow(RangeError);
  });

  test("rejects a zero duration even with a positive interval", () => {
    expect(() => atemporal.findAvailableSlots({
      range: { start: "2023-01-01T09:00:00", end: "2023-01-01T10:00:00" },
      duration: { minutes: 0 },
      interval: { minutes: 30 },
      busySlots: [],
    })).toThrow(RangeError);
  });

  test("ignores reversed and empty busy periods", () => {
    const slots = atemporal.findAvailableSlots({
      range: { start: "2023-01-01T09:00:00", end: "2023-01-01T10:00:00" },
      duration: { hours: 1 },
      busySlots: [
        { start: "2023-01-01T09:45:00", end: "2023-01-01T09:15:00" },
        { start: "2023-01-01T09:30:00", end: "2023-01-01T09:30:00" },
      ],
    });
    expect(slots).toHaveLength(1);
  });
});

describe("bounded slot search", () => {
  const range = { start: "2026-01-05T09:00Z", end: "2026-01-05T17:00Z" };
  const duration = { minutes: 30 };

  test.each([0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])("rejects limit %s", limit => {
    expect(() => atemporal.findAvailableSlots({ range, duration, limit, busySlots: [] })).toThrow(RangeError);
  });

  test("finds the first free starts on the original grid after unsorted, nested and touching blocks", () => {
    const busySlots = [
      { start: "2026-01-05T10:00Z", end: "2026-01-05T10:15Z" },
      { start: "2026-01-05T09:05Z", end: "2026-01-05T10:17Z" },
      { start: "2026-01-05T10:17Z", end: "2026-01-05T11:05Z" },
      { start: "2026-01-05T11:45Z", end: "2026-01-05T12:00Z" },
    ];
    const options = { range, duration, busySlots, interval: { minutes: 15 } };
    const starts = atemporal.findAvailableSlots({ ...options, limit: 2 });
    expect(starts.map(d => d.format("HH:mm"))).toEqual(["11:15", "12:00"]);
    expect(starts.map(String)).toEqual(atemporal.findAvailableSlots(options).slice(0, 2).map(String));
  });

  test("jumps to the first free nanosecond without enumerating a whole day", () => {
    const start = "2026-02-01T00:00:00Z";
    const end = "2026-02-01T23:59:59.999999999Z";
    const slots = atemporal.findAvailableSlots({
      range: { start, end: "2026-02-02T00:00:00Z" },
      busySlots: [{ start, end }],
      duration: { nanoseconds: 1 },
      limit: 1,
    });
    expect(slots.map(slot => slot.raw.toInstant().toString())).toEqual([end]);
  });

  test("retains local calendar steps across a DST transition", () => {
    const slots = atemporal.findAvailableSlots({
      range: { start: "2026-03-06T09:00[America/New_York]", end: "2026-03-10T10:00[America/New_York]" },
      busySlots: [{ start: "2026-03-05T00:00Z", end: "2026-03-09T13:00Z" }],
      duration: { hours: 1 },
      interval: { days: 1 },
      limit: 1,
    });
    expect(slots.map(String)).toEqual(["2026-03-09T09:00:00-04:00"]);
  });

  test("stops at Temporal's maximum instant even if the next step overflows", () => {
    const end = 8640000000000000;
    const options = { range: { start: end - 60000, end }, busySlots: [] };
    expect(atemporal.findAvailableSlots({ ...options, duration: { minutes: 1 }, interval: { hours: 1 } })).toHaveLength(1);
    expect(atemporal.findAvailableSlots({ ...options, duration })).toEqual([]);
  });
});
