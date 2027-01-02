# businessDays

Adds calculations for working days, allowing you to skip weekends and holidays.

## Usage

```ts
import atemporal from "atemporal";
import businessDays from "atemporal/plugins/businessDays";

atemporal.extend(businessDays);

// Configure (optional)
atemporal.setBusinessDaysConfig({
  holidays: ["2023-12-25", "2024-01-01"],
  weekendDays: [6, 7], // Saturday, Sunday (ISO: 1=Monday, 7=Sunday)
});

const friday = atemporal("2023-01-06");
const monday = friday.addBusinessDays(1); // Skips Sat/Sun
console.log(monday.format("YYYY-MM-DD")); // "2023-01-09" (Monday)
```

## Configuration

### `atemporal.setBusinessDaysConfig(config)`

```ts
interface BusinessDaysOptions {
  holidays?: (string | Date)[];       // Array of ISO date strings (YYYY-MM-DD)
  weekendDays?: number[];    // Days considered weekend (1=Monday, 7=Sunday). Default: [6, 7]
}

atemporal.setBusinessDaysConfig({
  holidays: [
    "2024-01-01", // New Year's Day
    "2024-12-25", // Christmas
  ],
  weekendDays: [5, 6], // Friday and Saturday (e.g., Middle East)
});
```

> [!NOTE]
> Holidays should be provided as ISO date strings in the format `YYYY-MM-DD`. JavaScript `Date` values use their UTC calendar date.

`weekendDays` must contain ISO weekday numbers from 1 to 7 and leave at least one business day. Invalid values throw a `RangeError`.

## Methods

### `.isBusinessDay()`

Returns `true` if the date is neither a holiday nor a weekend day.

```ts
const day = atemporal("2024-01-01");
day.isBusinessDay(); // false (holiday)
```

### `.isHoliday()`

Returns `true` if the date is in the configured holidays list.

```ts
const christmas = atemporal("2024-12-25");
christmas.isHoliday(); // true
```

### `.isWeekend()`

Returns `true` if the date falls on a configured weekend day.

```ts
const sunday = atemporal("2024-01-07");
sunday.isWeekend(); // true (Sunday)

atemporal.setBusinessDaysConfig({ weekendDays: [5, 6] });
const friday = atemporal("2024-01-05");
friday.isWeekend(); // true (Friday)
```

### `.addBusinessDays(n)`

Adds `n` working days, skipping weekends and holidays. `n` must be a safe integer.

```ts
atemporal.setBusinessDaysConfig({ holidays: ["2024-07-05"], weekendDays: [6, 7] });
const thursday = atemporal("2024-07-04");
thursday.addBusinessDays(1);  // Next business day after skipping Friday (holiday) + weekend
// => Monday 2024-07-08
```

### `.subtractBusinessDays(n)`

Subtracts `n` working days (delegates to `addBusinessDays(-n)`).

```ts
const monday = atemporal("2024-01-08");
monday.subtractBusinessDays(1); // Previous business day (Friday)
// => 2024-01-05
```

### `.nextBusinessDay()`

Returns the next business day after the current date.

```ts
const friday = atemporal("2024-01-05");
friday.nextBusinessDay(); // Monday 2024-01-08 (skips weekend)
```

### `.previousBusinessDay()`

Returns the last business day strictly before the current local date. It is
equivalent to `.subtractBusinessDays(1)` and respects the same weekend and
holiday configuration.

```ts
atemporal.setBusinessDaysConfig({ holidays: ["2026-12-25"], weekendDays: [6, 7] });
const monday = atemporal.parse("2026-12-28T09:00", { timeZone: "America/New_York" });
monday.previousBusinessDay().toString(); // "2026-12-24T09:00:00-05:00"
```

## Calendar behavior

Business-day arithmetic preserves the original local time when crossing a
weekend with a clock change. It skips dates missing from the local calendar.
If the requested time falls in a gap on the destination date, Temporal moves
it forward by the size of the gap. Holiday lookup uses a set built when you
configure the calendar.
