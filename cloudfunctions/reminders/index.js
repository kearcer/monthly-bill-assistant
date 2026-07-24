const cloud = require('wx-server-sdk')
const { occurrenceKey } = require('./schedule')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const COLLECTION = 'reminders'

function validReminder(value) {
  return value && typeof value.localId === 'string' && typeof value.text === 'string' && value.text.trim() &&
    (value.repeat === 'daily' || value.repeat === 'once') && /^\d{4}-\d{2}-\d{2}$/.test(value.date || '') &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime || '') && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.endTime || '') &&
    typeof value.templateId === 'string' && value.templateId && /^[a-zA-Z]+\d+$/.test(value.textKey || '') && /^[a-zA-Z]+\d+$/.test(value.timeKey || '')
}

async function saveReminder(openid, value) {
  if (!validReminder(value)) throw new Error('提醒数据格式不正确')
  const reminder = {
    openid, localId: value.localId.slice(0, 80), text: value.text.trim().slice(0, 120), repeat: value.repeat,
    date: value.date, startTime: value.startTime, endTime: value.endTime, templateId: value.templateId,
    textKey: value.textKey, timeKey: value.timeKey, longTerm: !!value.longTerm, page: value.page || 'pages/home/home',
    enabled: true, updatedAt: db.serverDate()
  }
  const existing = await db.collection(COLLECTION).where({ openid, localId: reminder.localId }).limit(1).get()
  if (existing.data.length) {
    await db.collection(COLLECTION).doc(existing.data[0]._id).update({ data: reminder })
    return { ok: true, id: existing.data[0]._id }
  }
  const result = await db.collection(COLLECTION).add({ data: { ...reminder, createdAt: db.serverDate(), lastSentKey: '' } })
  return { ok: true, id: result._id }
}

async function removeReminder(openid, localId) {
  if (typeof localId !== 'string' || !localId) throw new Error('留言 ID 不正确')
  await db.collection(COLLECTION).where({ openid, localId }).remove()
  return { ok: true }
}

function ping(openid) {
  return { ok: true, openid, collection: COLLECTION }
}

async function sendDueReminders() {
  // ponytail: personal-app batch; paginate here if enabled reminders can exceed 100.
  const result = await db.collection(COLLECTION).where({ enabled: true }).limit(100).get()
  let sent = 0
  for (const reminder of result.data) {
    const key = occurrenceKey(reminder)
    if (!key || reminder.lastSentKey === key) continue
    try {
      const data = {}
      data[reminder.textKey] = { value: [...reminder.text].slice(0, 20).join('') }
      data[reminder.timeKey] = { value: reminder.startTime }
      await cloud.openapi.subscribeMessage.send({ touser: reminder.openid, templateId: reminder.templateId, page: reminder.page, data })
      const keepEnabled = reminder.repeat === 'daily' && reminder.longTerm
      await db.collection(COLLECTION).doc(reminder._id).update({ data: { lastSentKey: key, lastSentAt: db.serverDate(), enabled: keepEnabled } })
      sent++
    } catch (error) {
      await db.collection(COLLECTION).doc(reminder._id).update({ data: { enabled: false, lastError: String(error.errCode || error.message || error).slice(0, 200), lastErrorAt: db.serverDate() } })
    }
  }
  return { ok: true, checked: result.data.length, sent }
}

exports.main = async (event) => {
  if (event && event.action === 'ping') return ping(cloud.getWXContext().OPENID)
  if (event && event.action === 'save') return saveReminder(cloud.getWXContext().OPENID, event.reminder)
  if (event && event.action === 'remove') return removeReminder(cloud.getWXContext().OPENID, event.localId)
  return sendDueReminders()
}
