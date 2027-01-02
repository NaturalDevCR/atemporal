# timeSlots

Find available free time slots in a schedule.

## Usage

```ts
import atemporal from "atemporal";
import timeSlots from "atemporal/plugins/timeSlots";

atemporal.extend(timeSlots);

const slots = atemporal.findAvailableSlots({
  range: { start: "2023-01-01T09:00:00", end: "2023-01-01T17:00:00" },
  duration: { minutes: 30 },
  interval: { minutes: 30 },
  busySlots: [{ start: "2023-01-01T12:00:00", end: "2023-01-01T13:00:00" }],
});

// Each result is the start of an available slot.
// slots[0].format("HH:mm"); // "09:00"
```

## API

### `atemporal.findAvailableSlots(options)`

### Options

```ts
interface AvailabilityOptions {
  range: DateRange;                // { start, end } — the search window
  duration: Temporal.DurationLike; // Duration of each slot
  interval?: Temporal.DurationLike; // Gap between slot start times (default: same as duration)
  limit?: number;                 // Maximum number of free starts to return
  busySlots: Array<DateRange>;     // Array of { start, end } — occupied periods
}
```

### Return Type

Returns `TemporalWrapper[]`. Add the requested duration to a start value to get the end of that slot. A zero or negative duration or interval throws a `RangeError`.

### Getting the first available appointment

Pass a positive safe integer as `limit` to stop as soon as that many free starts
are found. An invalid limit throws a `RangeError`. Omit it to return all starts.

```ts
const [first] = atemporal.findAvailableSlots({
  range: { start: "2026-01-05T09:00Z", end: "2026-01-05T17:00Z" },
  duration: { minutes: 30 },
  interval: { minutes: 15 },
  busySlots: [{ start: "2026-01-05T09:00Z", end: "2026-01-05T10:07Z" }],
  limit: 1,
});
first?.toISOString(); // "2026-01-05T10:15:00.000Z"
```

## How It Works

Starts follow the interval from the beginning of the window. An appointment
can end exactly when a busy period begins or start exactly when it ends.
The search sorts busy periods once and skips expired entries as it advances.
For fixed intervals it can jump over a reservation while staying on the
original schedule. Calendar intervals advance one step at a time to account
for changes in local time.

## Examples

### Basic 30-minute slots

```ts
const slots = atemporal.findAvailableSlots({
  range: { start: "2023-01-01T09:00:00", end: "2023-01-01T11:00:00" },
  duration: { minutes: 30 },
  busySlots: [{ start: "2023-01-01T09:30:00", end: "2023-01-01T10:00:00" }],
});

// 4 slots total (3 free + 1 blocked):
// 09:00-09:30 ✓
// 09:30-10:00 ✗ (busy)
// 10:00-10:30 ✓
// 10:30-11:00 ✓
```

### Multiple overlapping busy slots

```ts
const slots = atemporal.findAvailableSlots({
  range: { start: "2023-01-01T09:00:00", end: "2023-01-01T12:00:00" },
  duration: { minutes: 30 },
  busySlots: [
    { start: "2023-01-01T09:30:00", end: "2023-01-01T10:00:00" },
    { start: "2023-01-01T09:45:00", end: "2023-01-01T10:15:00" }, // Overlaps with previous
  ],
});

// Overlapping busy slots block 09:30-10:15
// Result: 09:00-09:30, 10:30-11:00, 11:00-11:30, 11:30-12:00
```

### Custom interval (gap between slots)

```ts
const slots = atemporal.findAvailableSlots({
  range: { start: "2023-01-01T09:00:00", end: "2023-01-01T10:00:00" },
  duration: { minutes: 15 },
  interval: { minutes: 30 }, // Slots start every 30 minutes
  busySlots: [],
});

// 15-minute slots starting every 30 minutes:
// 09:00-09:15, 09:30-09:45
```
