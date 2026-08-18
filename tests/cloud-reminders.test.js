const { occurrenceKey } = require('../cloudfunctions/reminders/schedule')

const daily = { repeat: 'daily', startTime: '08:00', endTime: '09:00' }
if (occurrenceKey(daily, new Date('2026-07-21T00:30:00Z').getTime()) !== '2026-07-21') throw new Error('每天云提醒时间错误')
const overnight = { repeat: 'daily', startTime: '22:00', endTime: '01:00' }
if (occurrenceKey(overnight, new Date('2026-07-21T16:30:00Z').getTime()) !== '2026-07-21') throw new Error('跨午夜云提醒周期错误')
const once = { repeat: 'once', date: '2026-07-21', startTime: '22:00', endTime: '01:00' }
if (occurrenceKey(once, new Date('2026-07-21T16:30:00Z').getTime()) !== '2026-07-21') throw new Error('单次云提醒时间错误')
console.log('云提醒时间测试通过')
