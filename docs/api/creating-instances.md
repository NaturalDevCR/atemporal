# Creating Instances

You can create an `atemporal` instance from various input types:

> In v3, prefer the explicit constructors for new code when the value category
> is known: `atemporal.instant()` for instants, `atemporal.date()` for dates,
> `atemporal.plainDateTime()` for zone-free civil times, and
> `atemporal.zonedDateTime()` for scheduled values. The callable wrapper below
> remains available as a deprecated compatibility facade. Raw constructor results
> use Temporal methods; `.format()` and installed plugins belong to wrappers.

```ts
const instant = atemporal.instant("2026-07-15T10:00:00Z");
const invoiceDate = atemporal.date("2026-07-15");
const businessHours = atemporal.plainDateTime("2026-07-15T09:00:00");
const meeting = atemporal.zonedDateTime("2026-07-15T10:00:00", {
  timeZone: "America/Costa_Rica",
});
```

```ts
import atemporal from "atemporal";

// Current date and time in the default time zone (UTC)
atemporal();

// From an ISO 8601 string (with or without 'Z')
atemporal("2025-07-09T15:30:00");
atemporal("2025-07-09T15:30:00Z");

// From a JavaScript Date object
atemporal(new Date());

// From a Unix timestamp (in seconds)
atemporal.unix(1752096000); // => 2025-07-09T00:00:00Z

// From a Unix timestamp (in milliseconds)
atemporal(1752096000000);

// From an array: [year, month, day, hour, min, sec, ms]
atemporal([2025, 7, 9, 15, 30]);

// From an object
atemporal({ year: 2025, month: 7, day: 9 });

// Clone an existing instance
const original = atemporal();
const clone = atemporal(original);

// Specify a time zone on creation
atemporal("2025-01-01T12:00:00", "America/New_York");
```

The callable factory accepts minute precision, fractions of a second up to
nine digits, and bracketed time zones. For example,
`atemporal("2026-11-01T01:30-05:00[America/New_York]")` selects the second
occurrence of 01:30. An explicit target zone converts that instant.
Impossible dates such as `2026-04-31` return an invalid wrapper.

The strings `today`, `tomorrow`, and `yesterday` resolve to the start of the
local day in the requested zone. Time-only strings such as `09:30` use the
current date in that zone, including after midnight.

## `atemporal.from()`

`atemporal.from(input, timeZone?)` is an alias for `atemporal(input, timeZone?)`. Both work identically:

```ts
atemporal.from("2025-07-09T15:30:00");
atemporal.from([2025, 7, 9], "Europe/London");
```

## `atemporal.unix()`

Create an instance from a Unix timestamp in seconds:

```ts
atemporal.unix(1752096000); // => 2025-07-09T00:00:00Z
```

For millisecond timestamps, use `atemporal(number)`:

```ts
atemporal(1752096000000); // Same result
```

## Native Temporal Objects

Atemporal accepts native `Temporal` objects directly:

```ts
import { Temporal } from "@js-temporal/polyfill";

const zdt = Temporal.ZonedDateTime.from("2025-07-09T15:30:00[UTC]");
const date = atemporal(zdt);

const plain = Temporal.PlainDateTime.from({ year: 2025, month: 7, day: 9 });
const date2 = atemporal(plain);

const instant = Temporal.Instant.fromEpochMilliseconds(1752096000000);
const date3 = atemporal(instant);
```

## Null and Undefined Handling

When no input is provided, or when `null` or `undefined` is passed, the current date and time is used:

```ts
atemporal();       // Current time
atemporal(null);   // Current time
atemporal(undefined); // Current time
```

## Error Behavior

The callable compatibility factory creates an invalid wrapper for malformed date
input. Check validity with `.isValid()`. Explicit constructors and `parse()` throw
`InvalidDateError`; `tryParse()` returns `null`:

```ts
const maybeDate = atemporal("not a valid date");
console.log(maybeDate.isValid()); // false
console.log(maybeDate.format("YYYY-MM-DD")); // "Invalid Date"
```

You can pre-validate inputs before creating instances:

```ts
if (atemporal.isValid(userInput)) {
  const date = atemporal(userInput);
  // Safe to use
} else {
  console.error("Invalid date input");
}
```

## Firebase/Firestore Timestamps

Atemporal provides first-class support for Firebase/Firestore timestamp objects, supporting both standard and underscore formats:

### Supported Formats

**Standard Format** (most common):

```ts
const standardTimestamp = {
  seconds: 1672531200,
  nanoseconds: 500000000,
};
const date = atemporal(standardTimestamp);
console.log(date.toString()); // => "2023-01-01T00:00:00.500Z"
```

**Underscore Format** (v0.3.0+):

```ts
const underscoreTimestamp = {
  _seconds: 1672531200,
  _nanoseconds: 500000000,
};
const date2 = atemporal(underscoreTimestamp);
console.log(date2.toString()); // => "2023-01-01T00:00:00.500Z"
```

### Working with Firestore Data

When working with Firestore documents, timestamps are automatically handled:

```ts
// Assuming you have a Firestore document with a timestamp field
const doc = await getDoc(docRef);
const data = doc.data();

// The timestamp field can be parsed directly
const createdAt = atemporal(data.createdAt);
console.log(createdAt.format("YYYY-MM-DD HH:mm:ss"));

// Works with both formats seamlessly
const updatedAt = atemporal(data.updatedAt); // Could be either format
console.log(updatedAt.fromNow());
```
