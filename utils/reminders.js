function two(value) { return String(value).padStart(2, '0') }
function dateText(date) { return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}` }
function timeText(date) { return `${two(date.getHours())}:${two(date.getMinutes())}` }
function minutes(value) { const parts = String(value || '').split(':'); return Number(parts[0]) * 60 + Number(parts[1]) }
function nextDay(value) { const date = new Date(`${value}T00:00:00`); date.setDate(date.getDate() + 1); return dateText(date) }

function isActive(reminder, now = new Date()) {
  const day = dateText(now)
  const current = minutes(timeText(now))
  const start = minutes(reminder.startTime)
  const end = minutes(reminder.endTime)
  if (reminder.repeat === 'daily') return start <= end ? current >= start && current <= end : current >= start || current <= end
  if (start <= end) return day === reminder.date && current >= start && current <= end
  return (day === reminder.date && current >= start) || (day === nextDay(reminder.date) && current <= end)
}

function scheduleText(reminder) {
  const period = `${reminder.startTime}-${reminder.endTime}`
  return reminder.repeat === 'daily' ? `每天 ${period}` : `${reminder.date} ${period}`
}

module.exports = { dateText, timeText, isActive, scheduleText }
