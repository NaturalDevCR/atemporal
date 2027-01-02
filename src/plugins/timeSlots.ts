/**
 * @file This plugin adds functionality to find available time slots within a given range,
 * considering a list of busy periods.
 */

import type { Temporal } from "../types/temporal";
import type { TemporalWrapper } from "../TemporalWrapper";
import type { Plugin, AtemporalFactory, DateInput } from "../types";
import { markAsPlugin } from '../typeGuards';

export interface TimeSlot {
  start: DateInput;
  end: DateInput;
}

export interface AvailabilityOptions {
  /** The overall window to search for slots. */
  range: TimeSlot;
  /** The duration of the desired slot. */
  duration: Temporal.DurationLike;
  /** Spacing between starts. Defaults to the slot duration. */
  interval?: Temporal.DurationLike;
  /** Return at most this many starts in chronological order. */
  limit?: number;
  /** Array of busy periods to avoid. */
  busySlots: TimeSlot[];
}

/**
 * Normalizes a TimeSlot to Temporal.ZonedDateTime objects.
 */
function normalizeSlot(
  slot: TimeSlot,
  atemporal: AtemporalFactory
): { start: TemporalWrapper; end: TemporalWrapper } | null {
  if (slot.start == null || slot.end == null) return null;
  const start = atemporal(slot.start);
  const end = atemporal(slot.end);
  if (!start.isValid() || !end.isValid() || start.raw.epochNanoseconds >= end.raw.epochNanoseconds) return null;
  return { start, end };
}

function advance(cursor: TemporalWrapper, step: Temporal.Duration): TemporalWrapper | null {
  let next: TemporalWrapper;
  try {
    next = cursor.add(step);
  } catch (error) {
    // A positive step beyond Temporal's upper bound also exceeds the window.
    if (error instanceof RangeError) return null;
    throw error;
  }
  if (next.raw.epochNanoseconds <= cursor.raw.epochNanoseconds) {
    throw new RangeError("Slot duration and interval must advance time");
  }
  return next;
}

const timeSlotsPlugin: Plugin = (_Atemporal, atemporal: AtemporalFactory) => {
  /**
   * Finds available start times for slots of a given duration within a range,
   * avoiding specified busy slots.
   */
  atemporal.findAvailableSlots = (
    options: AvailabilityOptions
  ): TemporalWrapper[] => {
    const { range, duration, busySlots, limit } = options;
    if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1)) {
      throw new RangeError("Slot limit must be a positive safe integer");
    }

    const window = normalizeSlot(range, atemporal);
    if (!window) return [];

    const durationObj = atemporal.duration(duration);
    const intervalObj = options.interval === undefined ? durationObj : atemporal.duration(options.interval);
    if (durationObj.sign <= 0 || intervalObj.sign <= 0) {
      throw new RangeError("Slot duration and interval must be positive");
    }

    const end = window.end.raw.epochNanoseconds;
    const busy = busySlots
      .map(slot => normalizeSlot(slot, atemporal))
      .filter(slot => slot !== null)
      .map(slot => ({ start: slot.start.raw.epochNanoseconds, end: slot.end.raw.epochNanoseconds }))
      .filter(slot => slot.start < end && slot.end > window.start.raw.epochNanoseconds)
      .sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);

    const results: TemporalWrapper[] = [];
    const fixedStep = !intervalObj.years && !intervalObj.months && !intervalObj.weeks && !intervalObj.days;
    let cursor = window.start;
    let index = 0;
    while (cursor.raw.epochNanoseconds < end) {
      const start = cursor.raw.epochNanoseconds;
      // Only the first unexpired period can rule out an otherwise free slot.
      // This also works for nested periods and allows touching boundaries.
      while (index < busy.length && busy[index].end <= start) index++;
      const block = busy[index];
      const slotEnd = advance(cursor, durationObj);
      if (!slotEnd || slotEnd.raw.epochNanoseconds > end) break;

      const free = !block || slotEnd.raw.epochNanoseconds <= block.start;
      if (free) {
        results.push(cursor);
        if (results.length === limit) break;
      } else if (block.end >= end) {
        break;
      }

      const next = intervalObj === durationObj ? slotEnd : advance(cursor, intervalObj);
      if (!next) break;
      // Jump over a busy period on the original grid. Calendar steps must
      // advance individually because their elapsed length can vary across DST.
      if (!free && fixedStep && next.raw.epochNanoseconds < block.end) {
        const step = next.raw.epochNanoseconds - start;
        const delta = ((block.end - start + step - 1n) / step) * step;
        if (start + delta >= end) break;
        cursor = cursor.add(atemporal.duration({
          seconds: Number(delta / 1_000_000_000n),
          nanoseconds: Number(delta % 1_000_000_000n),
        }));
      } else {
        cursor = next;
      }
    }

    return results;
  };
};

// --- Module Augmentation ---

declare module "../types" {
  interface AtemporalFactory {
    findAvailableSlots(options: AvailabilityOptions): TemporalWrapper[];
  }
}

export default markAsPlugin(timeSlotsPlugin, {
  name: 'timeSlots',
  official: true,
});
