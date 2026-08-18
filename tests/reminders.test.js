const { isActive, scheduleText } = require('../utils/reminders')

function at(value) { return new Date(value) }
const daily = { repeat: 'daily', startTime: '08:00', endTime: '09:00' }
if (!isActive(daily, at('2026-07-21T08:30:00'))) throw new Error('每天留言未在时间段内显示')
if (isActive(daily, at('2026-07-21T10:00:00'))) throw new Error('每天留言在时间段外显示')
const once = { repeat: 'once', date: '2026-07-21', startTime: '22:00', endTime: '01:00' }
if (!isActive(once, at('2026-07-22T00:30:00'))) throw new Error('跨午夜单次留言未显示')
if (isActive(once, at('2026-07-22T02:00:00'))) throw new Error('跨午夜单次留言超时显示')
if (scheduleText(daily) !== '每天 08:00-09:00') throw new Error('留言时间文案错误')
console.log('留言提醒测试通过')
