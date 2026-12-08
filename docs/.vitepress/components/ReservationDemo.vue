<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { withBase } from 'vitepress'

const availability = shallowRef<typeof import('./reservationAvailability')>()
const failed = ref(false)
const timeZone = ref('America/New_York')
const duration = ref(30)
const days = computed(() => availability.value?.getReservationAvailability(duration.value, timeZone.value))

onMounted(async () => {
  try {
    availability.value = await import('./reservationAvailability')
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <section id="reservation-availability" aria-labelledby="reservation-title" class="reservation-demo">
    <header class="demo-header">
      <div>
        <h2 id="reservation-title">Reservation availability</h2>
        <p>Find a December 2026 appointment at a New York office.</p>
      </div>
      <a :href="withBase('/guide/playground.html')">See how it works</a>
    </header>

    <div class="demo-controls">
      <label>
        Display time zone
        <select v-model="timeZone" :disabled="!days" aria-controls="reservation-results">
          <option value="America/New_York">New York</option>
          <option value="America/Los_Angeles">Los Angeles</option>
          <option value="UTC">UTC</option>
          <option value="Asia/Tokyo">Tokyo</option>
        </select>
      </label>
      <label>
        Appointment duration
        <select v-model.number="duration" :disabled="!days" aria-controls="reservation-results">
          <option :value="30">30 minutes</option>
          <option :value="60">60 minutes</option>
          <option :value="90">90 minutes</option>
        </select>
      </label>
    </div>

    <div id="reservation-results" aria-live="polite">
      <p v-if="failed" class="demo-status">The demo could not load. The guide includes a runnable example.</p>
      <p v-else-if="!days" class="demo-status">Loading availability…</p>
      <template v-else>
        <p class="calendar-note">Dates follow the New York office calendar. Times use your selected zone.</p>
        <div class="demo-days">
          <article v-for="day in days" :key="day.date" class="demo-day">
            <h3><time :datetime="day.date">{{ day.label }}</time></h3>
            <p v-if="day.closed" class="closed-day">{{ day.reason }}</p>
            <template v-else>
              <dl class="day-hours">
                <div>
                  <dt>Office hours</dt>
                  <dd>{{ day.hours }}</dd>
                </div>
                <div>
                  <dt>Occupied</dt>
                  <dd><span v-for="period in day.busy" :key="period">{{ period }}</span></dd>
                </div>
              </dl>
              <template v-if="day.slots.length">
                <p class="slot-heading">{{ day.slots.length }} available slots</p>
                <ul class="demo-slots" aria-label="Available time slots" role="list">
                  <li v-for="slot in day.slots" :key="slot">{{ slot }}</li>
                </ul>
              </template>
              <p v-else class="slot-heading">No slots fit this duration.</p>
            </template>
          </article>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.reservation-demo {
  margin-top: 48px;
  padding: clamp(16px, 4vw, 32px);
  border: 1px solid var(--vp-c-divider);
  border-radius: 16px;
  background: var(--vp-c-bg-soft);
  scroll-margin-top: calc(var(--vp-nav-height) + 16px);
}

.demo-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 24px;
}

.demo-header h2,
.demo-day h3 {
  margin: 0;
  padding: 0;
  border: 0;
}

.demo-header p,
.calendar-note,
.demo-status {
  margin: 8px 0 0;
  color: var(--vp-c-text-2);
}

.demo-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  margin: 20px 0 12px;
}

.demo-controls label {
  display: grid;
  flex: 0 1 200px;
  max-width: 100%;
  gap: 4px;
  font-size: 14px;
  font-weight: 600;
}

.demo-controls select {
  width: 100%;
  min-height: 40px;
  padding: 4px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
  appearance: auto;
}

.demo-controls select:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.calendar-note {
  font-size: 14px;
}

.demo-days {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.demo-day {
  padding: 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
}

.day-hours {
  display: grid;
  gap: 4px;
  margin-top: 8px;
  font-size: 14px;
  color: var(--vp-c-text-2);
}

.day-hours div,
.day-hours dd {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
  margin: 0;
}

.day-hours dt,
.demo-day .slot-heading {
  font-weight: 600;
}

.demo-day .slot-heading,
.demo-day .closed-day {
  margin: 12px 0 0;
}

.demo-day .demo-slots {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}

.demo-slots li + li {
  margin: 0;
}

.demo-slots li {
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 640px) {
  .demo-controls label {
    flex-grow: 1;
  }

  .demo-days {
    grid-template-columns: 1fr;
  }
}
</style>
