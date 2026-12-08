import atemporal, { type Atemporal } from 'atemporal'
import businessDays from 'atemporal/plugins/businessDays'
import timeSlots from 'atemporal/plugins/timeSlots'

const officeZone = 'America/New_York'
const christmas = '2026-12-25'

atemporal.extend(businessDays)
atemporal.extend(timeSlots)
atemporal.setBusinessDaysConfig({ holidays: [christmas] })

type TimeRange = { start: Atemporal; end: Atemporal }

export function getReservationAvailability(minutes: number, timeZone: string) {
  return ['2026-12-24', christmas].map(date => {
    const at = (time: string) => atemporal.parse(`${date}T${time}`, { timeZone: officeZone })
    const opening = at('09:00')
    const label = opening.format('dddd, MMMM D', 'en-US')

    if (!opening.isBusinessDay()) {
      const reason = opening.isHoliday() ? 'Closed for Christmas' : 'Closed'
      return { date, label, closed: true as const, reason }
    }

    const range = { start: opening, end: at('13:00') }
    const busySlots = [
      { start: at('10:00'), end: at('11:00') },
      { start: at('12:00'), end: at('12:30') },
    ]
    const starts = atemporal.findAvailableSlots({
      range,
      duration: { minutes },
      interval: { minutes: 30 },
      busySlots,
    })

    const showWeekdays = [range.start, range.end].some(
      endpoint => endpoint.timeZone(timeZone).format('YYYY-MM-DD') !== date,
    )
    const formatRange = ({ start, end }: TimeRange) => {
      const localStart = start.timeZone(timeZone)
      const localEnd = end.timeZone(timeZone)
      const spansMidnight = localStart.format('YYYY-MM-DD') !== localEnd.format('YYYY-MM-DD')
      const first = localStart.format(showWeekdays ? 'ddd HH:mm' : 'HH:mm', 'en-US')
      const last = localEnd.format(spansMidnight ? 'ddd HH:mm' : 'HH:mm', 'en-US')
      return `${first}–${last}`
    }

    return {
      date,
      label,
      closed: false as const,
      hours: formatRange(range),
      busy: busySlots.map(formatRange),
      slots: starts.map(start => formatRange({ start, end: start.add(minutes, 'minutes') })),
    }
  })
}
