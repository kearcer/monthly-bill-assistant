const BILLS = 'mba_bills_v1'
const SETTINGS = 'mba_settings_v1'
const SECURITY = 'mba_security_v1'
const PROJECTS = 'mba_projects_v1'
const TRASH = 'mba_trash_v1'
const MESSAGES = 'mba_messages_v1'

const categories = [
  { name: '餐饮', icon: '餐', color: '#ff8a2a' },
  { name: '交通', icon: '行', color: '#3d7cff' },
  { name: '购物', icon: '购', color: '#8855ee' },
  { name: '居家', icon: '家', color: '#20bd7a' },
  { name: '娱乐', icon: '乐', color: '#ef5da8' },
  { name: '其他', icon: '其', color: '#667085' }
]

function cents(value) { return Math.round(Number(value || 0) * 100) }
function billType(item) { return item && item.type === '收入' ? '收入' : '支出' }
function signedCents(item) { return billType(item) === '收入' ? -cents(item.amount) : cents(item.amount) }
function amountText(item) { return `${billType(item) === '收入' ? '+' : '-'}¥${(cents(item.amount) / 100).toFixed(2)}` }
function defaultMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function getBills() { return wx.getStorageSync(BILLS) || [] }
function saveBills(items) { wx.setStorageSync(BILLS, items) }
function getBill(id) { return getBills().find(item => item.id === id) }
function getTrash() { return wx.getStorageSync(TRASH) || [] }
function saveTrash(items) { wx.setStorageSync(TRASH, items) }
function getMessages() { return wx.getStorageSync(MESSAGES) || [] }
function addMessage(message) {
  const item = { ...message, id: `${Date.now()}_${Math.random().toString(16).slice(2)}` }
  wx.setStorageSync(MESSAGES, [item].concat(getMessages()))
  return item
}
function updateMessage(id, patch) { wx.setStorageSync(MESSAGES, getMessages().map(item => item.id === id ? { ...item, ...patch, id } : item)) }
function removeMessage(id) { wx.setStorageSync(MESSAGES, getMessages().filter(item => item.id !== id)) }
function billKey(item) { return `${item.date}|${billType(item)}|${Math.round(Number(item.amount) * 100)}` }
function addBill(bill) {
  const items = getBills()
  items.unshift({ type: '支出', ...bill, id: `${Date.now()}_${Math.random().toString(16).slice(2)}` })
  saveBills(items)
}
function addBills(bills) {
  const now = Date.now()
  saveBills(bills.map((bill, index) => ({ type: '支出', ...bill, id: `${now}_${index}` })).concat(getBills()))
}
function removeBill(id) {
  return removeBills([id])
}
function removeBills(ids) {
  const selected = new Set(ids)
  const bills = getBills()
  const removed = bills.filter(item => selected.has(item.id))
  if (!removed.length) return 0
  const deletedAt = new Date().toISOString()
  saveBills(bills.filter(item => !selected.has(item.id)))
  saveTrash(removed.map(item => ({ ...item, deletedAt })).concat(getTrash()))
  return removed.length
}
function updateBill(id, patch) {
  const bills = getBills()
  const index = bills.findIndex(item => item.id === id)
  if (index < 0) return { ok: false, message: '账单不存在' }
  bills[index] = { ...bills[index], ...patch, id }
  saveBills(bills)
  return { ok: true, bill: bills[index] }
}
function deleteTrashedBill(id) { saveTrash(getTrash().filter(item => item.id !== id)) }
function clearTrash() {
  const count = getTrash().length
  saveTrash([])
  return count
}
function restoreBill(id) {
  const trash = getTrash()
  const bill = trash.find(item => item.id === id)
  if (!bill) return { ok: false, message: '账单不存在' }
  if (getBills().some(item => billKey(item) === billKey(bill))) return { ok: false, message: '恢复失败：账单已存在，建议直接删除' }
  const { deletedAt, mergedInto, ...restored } = bill
  saveBills([restored].concat(getBills()))
  saveTrash(trash.filter(item => item.id !== id))
  return { ok: true }
}
function trashAllBills() {
  const bills = getBills()
  if (!bills.length) return 0
  const deletedAt = new Date().toISOString()
  saveTrash(bills.map(item => ({ ...item, deletedAt })).concat(getTrash()))
  saveBills([])
  return bills.length
}
function linkBillToProject(billId, projectId) {
  const bills = getBills()
  const index = bills.findIndex(item => item.id === billId)
  if (index < 0) return { ok: false, message: '账单不存在' }
  if (bills[index].projectId === projectId) return { ok: false, message: '这笔账单已经导入过了' }
  if (bills.some(item => item.projectId === projectId && billKey(item) === billKey(bills[index]))) return { ok: false, message: '交易时间和金额相同，不能重复导入' }
  if (bills[index].projectId) return { ok: false, message: '这笔账单已关联到其他专项' }
  bills[index] = { ...bills[index], projectId }
  saveBills(bills)
  return { ok: true }
}
function unlinkBillFromProject(billId, projectId) {
  const bill = getBill(billId)
  if (!bill) return { ok: false, message: '账单不存在' }
  if (bill.projectId !== projectId) return { ok: false, message: '这笔账单不是从当前专项移入的' }
  return updateBill(billId, { projectId: '' })
}
function unlinkBillsFromProject(ids, projectId) {
  const selected = new Set(ids)
  const bills = getBills()
  let count = 0
  saveBills(bills.map(item => {
    if (!selected.has(item.id) || item.projectId !== projectId) return item
    count++
    return { ...item, projectId: '' }
  }))
  return count
}
function mergeBills(ids, projectId) {
  const uniqueIds = [...new Set(ids)]
  if (uniqueIds.length < 2) return { ok: false, message: '请至少选择两笔账单' }
  const bills = getBills()
  const selected = uniqueIds.map(id => bills.find(item => item.id === id)).filter(Boolean)
  if (selected.length !== uniqueIds.length) return { ok: false, message: '部分账单不存在' }
  const type = billType(selected[0])
  if (selected.some(item => billType(item) !== type)) return { ok: false, message: '只能合并同为支出或同为收入的账单' }
  if (selected.some(item => item.projectId && item.projectId !== projectId)) return { ok: false, message: '所选账单属于其他专项' }
  const categories = [...new Set(selected.map(item => item.category))]
  const merchants = [...new Set(selected.map(item => item.merchant))]
  const amount = selected.reduce((sum, item) => sum + cents(item.amount), 0) / 100
  const merged = {
    id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
    merchant: merchants.length === 1 ? merchants[0] : `合并账单（${selected.length}笔）`,
    amount, type, date: selected.map(item => item.date).sort().pop(), category: categories.length === 1 ? categories[0] : '其他',
    note: selected.map(item => `${item.merchant} ${amountText(item)}`).join('；').slice(0, 100), projectId
  }
  const selectedIds = new Set(uniqueIds)
  const deletedAt = new Date().toISOString()
  saveBills([merged].concat(bills.filter(item => !selectedIds.has(item.id))))
  saveTrash(selected.map(item => ({ ...item, deletedAt, mergedInto: merged.id })).concat(getTrash()))
  return { ok: true, bill: merged }
}
function getProjects() { return wx.getStorageSync(PROJECTS) || [] }
function getProject(id) { return getProjects().find(item => item.id === id) }
function addProject(project) {
  const item = { ...project, id: `${Date.now()}_${Math.random().toString(16).slice(2)}` }
  wx.setStorageSync(PROJECTS, [item].concat(getProjects()))
  return item
}
function updateProject(id, patch) { wx.setStorageSync(PROJECTS, getProjects().map(item => item.id === id ? { ...item, ...patch } : item)) }
function removeProject(id) { wx.setStorageSync(PROJECTS, getProjects().filter(item => item.id !== id)) }
function projectSummary(project) {
  const mode = project.mode || (project.category ? 'category' : 'linked')
  const excluded = new Set(project.excludedBillIds || [])
  const bills = getBills().filter(item => item.date.slice(0, 10) >= project.start && item.date.slice(0, 10) <= project.end && !excluded.has(item.id) && (mode === 'all' || (mode === 'category' ? item.category === project.category : item.projectId === project.id)))
  if (Array.isArray(project.billOrder) && project.billOrder.length) {
    const positions = Object.fromEntries(project.billOrder.map((id, index) => [id, index]))
    bills.sort((a, b) => (positions[a.id] === undefined ? Number.MAX_SAFE_INTEGER : positions[a.id]) - (positions[b.id] === undefined ? Number.MAX_SAFE_INTEGER : positions[b.id]))
  }
  const totalCents = bills.reduce((sum, item) => sum + signedCents(item), 0)
  const total = totalCents / 100
  const byCategory = categories.map(cat => {
    const amount = bills.filter(item => item.category === cat.name).reduce((sum, item) => sum + signedCents(item), 0) / 100
    return { ...cat, amount, percent: total ? Math.round(amount / total * 1000) / 10 : 0 }
  }).filter(item => item.amount > 0)
  return { bills, total, byCategory }
}
function getSettings() { return { budget: 8000, developerMode: false, ...(wx.getStorageSync(SETTINGS) || {}) } }
function saveSettings(value) { wx.setStorageSync(SETTINGS, { ...getSettings(), ...value }) }
function getCurrentMonth() { return getSettings().currentMonth || defaultMonth() }
function saveCurrentMonth(month) { saveSettings({ currentMonth: month }) }
function exportAllData() {
  return { app: 'monthly-bill-assistant', version: 1, exportedAt: new Date().toISOString(), bills: getBills(), trash: getTrash(), projects: getProjects(), messages: getMessages(), settings: getSettings(), security: wx.getStorageSync(SECURITY) || null }
}
function importAllData(data) {
  if (!data || data.app !== 'monthly-bill-assistant' || !Array.isArray(data.bills)) throw new Error('备份文件格式不正确')
  const bills = data.bills.map((item, index) => ({ ...item, id: item.id || `import_${Date.now()}_${index}` }))
  wx.setStorageSync(BILLS, bills)
  wx.setStorageSync(TRASH, Array.isArray(data.trash) ? data.trash : [])
  wx.setStorageSync(PROJECTS, Array.isArray(data.projects) ? data.projects : [])
  wx.setStorageSync(MESSAGES, Array.isArray(data.messages) ? data.messages.map(item => ({ ...item, notify: false })) : [])
  wx.setStorageSync(SETTINGS, data.settings && typeof data.settings === 'object' ? data.settings : { budget: 8000 })
  if (data.security) wx.setStorageSync(SECURITY, data.security)
  else wx.removeStorageSync(SECURITY)
  return { bills: bills.length, projects: (Array.isArray(data.projects) ? data.projects : []).length }
}
function hash(value, salt) {
  let h = 2166136261
  const text = `${salt}:${value}`
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0).toString(16)
}
function hasPassword() { return !!wx.getStorageSync(SECURITY) }
function setPassword(value) {
  const salt = `${Date.now()}${Math.random()}`
  wx.setStorageSync(SECURITY, { salt, digest: hash(value, salt) })
}
function verifyPassword(value) {
  const saved = wx.getStorageSync(SECURITY)
  return !!saved && saved.digest === hash(value, saved.salt)
}
function monthOf(date) { return String(date).slice(0, 7) }
function generalBills() { return getBills().filter(item => !item.projectId) }
function monthBills(month) { return generalBills().filter(item => monthOf(item.date) === month) }
function summarize(month) {
  const bills = monthBills(month)
  const totalCents = bills.reduce((sum, item) => sum + signedCents(item), 0)
  const total = totalCents / 100
  const byCategory = categories.map(cat => {
    const amount = bills.filter(item => item.category === cat.name).reduce((sum, item) => sum + signedCents(item), 0) / 100
    return { ...cat, amount, percent: total ? Math.round(amount / total * 1000) / 10 : 0 }
  }).filter(item => item.amount > 0)
  const byDay = {}
  bills.forEach(item => { const day = Number(item.date.slice(8, 10)); byDay[day] = ((byDay[day] || 0) * 100 + signedCents(item)) / 100 })
  return { bills, total, byCategory, byDay }
}
function ensureSeedData() {
  if (wx.getStorageSync(SETTINGS) === '') saveSettings({ budget: 8000 })
}
module.exports = { categories, amountText, getBill, getBills, generalBills, getTrash, getMessages, addMessage, updateMessage, removeMessage, addBill, addBills, removeBill, removeBills, updateBill, deleteTrashedBill, clearTrash, restoreBill, trashAllBills, linkBillToProject, unlinkBillFromProject, unlinkBillsFromProject, mergeBills, getProjects, getProject, addProject, updateProject, removeProject, projectSummary, getSettings, saveSettings, getCurrentMonth, saveCurrentMonth, exportAllData, importAllData, hasPassword, setPassword, verifyPassword, summarize, monthBills, ensureSeedData }
