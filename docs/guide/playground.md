# Playground

[Try the reservation demo](/#reservation-availability) to find free appointments
at a New York office. Change the appointment duration to see which slots fit
around existing bookings. Change the display time zone to see the same slots
in local time. The holiday stays tied to the office calendar.

## Run the example locally

With Node.js 22 or newer, install `atemporal` in your project and save the
following as `reservations.mjs`.

```sh
pnpm add atemporal
```

```js
import atemporal from 'atemporal'
import businessDays from 'atemporal/plugins/businessDays'
import timeSlots from 'atemporal/plugins/timeSlots'

atemporal.extend(businessDays)
atemporal.extend(timeSlots)
atemporal.setBusinessDaysConfig({ holidays: ['2026-12-25'] })

const officeZone = 'America/New_York'
const displayZone = 'UTC'
const minutes = 60

for (const date of ['2026-12-24', '2026-12-25']) {
  const at = time => atemporal.parse(`${date}T${time}`, { timeZone: officeZone })
  const start = at('09:00')

  if (!start.isBusinessDay()) {
    console.log(date, 'Closed')
    continue
  }

  const slots = atemporal.findAvailableSlots({
    range: { start, end: at('13:00') },
    duration: { minutes },
    interval: { minutes: 30 },
    busySlots: [
      { start: at('10:00'), end: at('11:00') },
      { start: at('12:00'), end: at('12:30') },
    ],
  })

  for (const slot of slots) {
    const localStart = slot.timeZone(displayZone)
    const localEnd = slot.add(minutes, 'minutes').timeZone(displayZone)
    console.log(date, `${localStart.format('HH:mm')}–${localEnd.format('HH:mm')}`)
  }
}
```

Run `node reservations.mjs`. This prints `14:00–15:00` and `16:00–17:00` on
December 24 in UTC, and `Closed` on December 25.

See [strict parsing](../api/parsing), [businessDays](../plugins/business-days),
and [timeSlots](../plugins/time-slots) for the APIs used in the demo.
