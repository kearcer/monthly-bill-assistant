function two(value) { return String(value).padStart(2, '0') }
function minutes(value) { const parts = String(value || '').split(':'); return Number(parts[0]) * 60 + Number(parts[1]) }
function shiftedDate(timestamp) { return new Date(timestamp + 8 * 60 * 60 * 1000) }
function dayText(date) { return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}` }
function previousDay(day) { const date = new Date(`${day}T00:00:00Z`); date.setUTCDate(date.getUTCDate() - 1); return dayText(date) }

function occurrenceKey(reminder, timestamp = Date.now()) {
  const now = shiftedDate(timestamp)
  const day = dayText(now)
  const current = now.getUTCHours() * 60 + now.getUTCMinutes()
  const start = minutes(reminder.startTime)
  const end = minutes(reminder.endTime)
  if (reminder.repeat === 'daily') {
    if (start <= end) return current >= start && current <= end ? day : ''
    if (current >= start) return day
    return current <= end ? previousDay(day) : ''
  }
  if (start <= end) return day === reminder.date && current >= start && current <= end ? reminder.date : ''
  if (day === reminder.date && current >= start) return reminder.date
  return day === dayAfter(reminder.date) && current <= end ? reminder.date : ''
}

function dayAfter(day) { const date = new Date(`${day}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); return dayText(date) }

module.exports = { occurrenceKey }
