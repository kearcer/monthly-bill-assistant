const BILLS = 'mba_bills_v1'
const SETTINGS = 'mba_settings_v1'
const SECURITY = 'mba_security_v1'
const PROJECTS = 'mba_projects_v1'
const TRASH = 'mba_trash_v1'

const categories = [
  { name: '餐饮', icon: '餐', color: '#ff8a2a' },
  { name: '交通', icon: '行', color: '#3d7cff' },
  { name: '购物', icon: '购', color: '#8855ee' },
  { name: '居家', icon: '家', color: '#20bd7a' },
  { name: '娱乐', icon: '乐', color: '#ef5da8' },
  { name: '其他', icon: '其', color: '#667085' }
]

function cents(value) { return Math.round(Number(value || 0) * 100) }
function defaultMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function getBills() { return wx.getStorageSync(BILLS) || [] }
function saveBills(items) { wx.setStorageSync(BILLS, items) }
function getTrash() { return wx.getStorageSync(TRASH) || [] }
function saveTrash(items) { wx.setStorageSync(TRASH, items) }
function billKey(item) { return `${item.date}|${Math.round(Number(item.amount) * 100)}|${item.merchant}` }
function addBill(bill) {
  const items = getBills()
  items.unshift({ ...bill, id: `${Date.now()}_${Math.random().toString(16).slice(2)}` })
  saveBills(items)
}
function addBills(bills) {
  const now = Date.now()
  saveBills(bills.map((bill, index) => ({ ...bill, id: `${now}_${index}` })).concat(getBills()))
}
function removeBill(id) {
  const bills = getBills()
  const bill = bills.find(item => item.id === id)
  if (!bill) return
  saveBills(bills.filter(item => item.id !== id))
  saveTrash([{ ...bill, deletedAt: new Date().toISOString() }].concat(getTrash()))
}
function deleteTrashedBill(id) { saveTrash(getTrash().filter(item => item.id !== id)) }
function restoreBill(id) {
  const trash = getTrash()
  const bill = trash.find(item => item.id === id)
  if (!bill) return { ok: false, message: '账单不存在' }
  if (getBills().some(item => billKey(item) === billKey(bill))) return { ok: false, message: '恢复失败：账单已存在，建议直接删除' }
  const { deletedAt, ...restored } = bill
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
  if (bills.some(item => item.projectId === projectId && billKey(item) === billKey(bills[index]))) return { ok: false, message: '专项中已有相同账单，不能重复导入' }
  if (bills[index].projectId) return { ok: false, message: '这笔账单已关联到其他专项' }
  bills[index] = { ...bills[index], projectId }
  saveBills(bills)
  return { ok: true }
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
  const bills = getBills().filter(item => item.date.slice(0, 10) >= project.start && item.date.slice(0, 10) <= project.end && (mode === 'all' || (mode === 'category' ? item.category === project.category : item.projectId === project.id)))
  const totalCents = bills.reduce((sum, item) => sum + cents(item.amount), 0)
  const total = totalCents / 100
  const byCategory = categories.map(cat => {
    const amount = bills.filter(item => item.category === cat.name).reduce((sum, item) => sum + cents(item.amount), 0) / 100
    return { ...cat, amount, percent: total ? Math.round(amount / total * 1000) / 10 : 0 }
  }).filter(item => item.amount > 0)
  return { bills, total, byCategory }
}
function getSettings() { return wx.getStorageSync(SETTINGS) || { budget: 8000 } }
function saveSettings(value) { wx.setStorageSync(SETTINGS, { ...getSettings(), ...value }) }
function getCurrentMonth() { return getSettings().currentMonth || defaultMonth() }
function saveCurrentMonth(month) { saveSettings({ currentMonth: month }) }
function exportAllData() {
  return { app: 'monthly-bill-assistant', version: 1, exportedAt: new Date().toISOString(), bills: getBills(), trash: getTrash(), projects: getProjects(), settings: getSettings(), security: wx.getStorageSync(SECURITY) || null }
}
function importAllData(data) {
  if (!data || data.app !== 'monthly-bill-assistant' || !Array.isArray(data.bills)) throw new Error('备份文件格式不正确')
  const bills = data.bills.map((item, index) => ({ ...item, id: item.id || `import_${Date.now()}_${index}` }))
  wx.setStorageSync(BILLS, bills)
  wx.setStorageSync(TRASH, Array.isArray(data.trash) ? data.trash : [])
  wx.setStorageSync(PROJECTS, Array.isArray(data.projects) ? data.projects : [])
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
function monthBills(month) { return getBills().filter(item => monthOf(item.date) === month) }
function summarize(month) {
  const bills = monthBills(month)
  const totalCents = bills.reduce((sum, item) => sum + cents(item.amount), 0)
  const total = totalCents / 100
  const byCategory = categories.map(cat => {
    const amount = bills.filter(item => item.category === cat.name).reduce((sum, item) => sum + cents(item.amount), 0) / 100
    return { ...cat, amount, percent: total ? Math.round(amount / total * 1000) / 10 : 0 }
  }).filter(item => item.amount > 0)
  const byDay = {}
  bills.forEach(item => { const day = Number(item.date.slice(8, 10)); byDay[day] = ((byDay[day] || 0) * 100 + cents(item.amount)) / 100 })
  return { bills, total, byCategory, byDay }
}
function ensureSeedData() {
  if (wx.getStorageSync(SETTINGS) === '') saveSettings({ budget: 8000 })
}
module.exports = { categories, getBills, getTrash, addBill, addBills, removeBill, deleteTrashedBill, restoreBill, trashAllBills, linkBillToProject, getProjects, getProject, addProject, updateProject, removeProject, projectSummary, getSettings, saveSettings, getCurrentMonth, saveCurrentMonth, exportAllData, importAllData, hasPassword, setPassword, verifyPassword, summarize, monthBills, ensureSeedData }
