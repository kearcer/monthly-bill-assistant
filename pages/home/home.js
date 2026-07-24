const store = require('../../utils/store')
const reminders = require('../../utils/reminders')
const { mergeCloudConfig, validateCloudConfig, canUseCloudNotice, cloudNoticeLabel } = require('../../utils/cloud-config')

function money(value) { const parts = (Math.round(Number(value || 0) * 100) / 100).toFixed(2).split('.'); return `${parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${parts[1]}` }
const DEFAULT_SECTIONS = { board: true, summary: false, actions: false, categories: false, trend: false, recent: false }
function defaultMessageForm() {
  const now = new Date()
  const end = new Date(now.getTime() + 60 * 60 * 1000)
  return { text: '', repeatIndex: 0, date: reminders.dateText(now), startTime: reminders.timeText(now), endTime: reminders.timeText(end), notify: false }
}

Page({
  data: {
    month: store.getCurrentMonth(), monthLabel: '', summary: { byCategory: [] }, recent: [], bars: [],
    sections: DEFAULT_SECTIONS, messages: [], activeMessages: [], creatingMessage: false,
    repeatModes: ['每天', '仅一次'], messageForm: defaultMessageForm(),
    cloudNoticeAvailable: false, cloudNoticeLabel: cloudNoticeLabel(), cloudNoticeHint: '配置云开发后可用'
  },
  onShow() {
    const settings = store.getSettings()
    this.setData({ month: store.getCurrentMonth(), sections: { ...DEFAULT_SECTIONS, ...(settings.homeSections || {}) } })
    this.refreshCloudState()
    this.refresh()
    this.refreshMessages()
    this.startMessageTimer()
  },
  onHide() { this.stopMessageTimer() },
  onUnload() { this.stopMessageTimer() },
  noop() {},
  startMessageTimer() { this.stopMessageTimer(); this.messageTimer = setInterval(() => this.refreshMessages(), 30000) },
  stopMessageTimer() { if (this.messageTimer) clearInterval(this.messageTimer); this.messageTimer = null },
  refreshCloudState() {
    const app = getApp()
    const config = app && typeof app.refreshCloudConfig === 'function' ? app.refreshCloudConfig() : mergeCloudConfig(store.getSettings().cloudNoticeConfig)
    this.cloudConfig = config
    const available = !!wx.cloud && canUseCloudNotice(config)
    this.setData({ cloudNoticeAvailable: available, cloudNoticeLabel: cloudNoticeLabel(config), cloudNoticeHint: available ? '可在“我的”页修改、测试或删除配置' : '未完成配置，去“我的”页填写后可开启通知' })
    return config
  },
  refreshMessages() {
    const config = this.cloudConfig || this.refreshCloudState()
    const messages = store.getMessages().map(item => ({ ...item, active: reminders.isActive(item), scheduleText: reminders.scheduleText(item), noticeLabel: item.notify ? (config.longTermSubscription ? '微信通知' : '通知已申请') : '' }))
    this.setData({ messages, activeMessages: messages.filter(item => item.active) })
  },
  toggleSection(e) {
    const key = e.currentTarget.dataset.key
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_SECTIONS, key)) return
    const sections = { ...this.data.sections, [key]: !this.data.sections[key] }
    this.setData({ sections })
    store.saveSettings({ homeSections: sections })
  },
  openMessageForm() {
    const sections = { ...this.data.sections, board: true }
    this.setData({ creatingMessage: true, messageForm: defaultMessageForm(), sections })
    store.saveSettings({ homeSections: sections })
  },
  openNoticeSettings() { this.setData({ creatingMessage: false }); wx.switchTab({ url: '/pages/profile/profile' }) },
  closeMessageForm() { this.setData({ creatingMessage: false }) },
  inputMessage(e) { this.setData({ 'messageForm.text': e.detail.value }) },
  changeRepeat(e) { this.setData({ 'messageForm.repeatIndex': Number(e.currentTarget.dataset.index) }) },
  changeMessageDate(e) { this.setData({ 'messageForm.date': e.detail.value }) },
  changeStartTime(e) { this.setData({ 'messageForm.startTime': e.detail.value }) },
  changeEndTime(e) { this.setData({ 'messageForm.endTime': e.detail.value }) },
  toggleMessageNotify(e) { this.setData({ 'messageForm.notify': !!e.detail.value }) },
  requestMessageNotice() {
    const config = this.cloudConfig || this.refreshCloudState()
    return new Promise((resolve, reject) => wx.requestSubscribeMessage({ tmplIds: [config.templateId], success: result => resolve(result[config.templateId] === 'accept'), fail: reject }))
  },
  syncMessageToCloud(item, config) {
    return wx.cloud.callFunction({
      name: 'reminders',
      data: { action: 'save', reminder: { localId: item.id, text: item.text, repeat: item.repeat, date: item.date, startTime: item.startTime, endTime: item.endTime, templateId: config.templateId, textKey: config.textKey, timeKey: config.timeKey, longTerm: config.longTermSubscription, page: 'pages/home/home' } }
    })
  },
  async saveMessage() {
    const form = this.data.messageForm
    const text = form.text.trim()
    if (!text) return wx.showToast({ title: '请输入留言内容', icon: 'none' })
    if (form.startTime === form.endTime) return wx.showToast({ title: '起止时间不能相同', icon: 'none' })
    const config = this.cloudConfig || this.refreshCloudState()
    let notify = false
    let noticeFailed = false
    if (form.notify) {
      const validation = validateCloudConfig(config, { requireComplete: true })
      if (!validation.ok || !wx.cloud) return wx.showToast({ title: validation.errors[0] || '请先完成通知配置', icon: 'none' })
      try { notify = await this.requestMessageNotice(); noticeFailed = !notify } catch (e) { noticeFailed = true }
    }
    const item = store.addMessage({ text: text.slice(0, 120), repeat: form.repeatIndex === 0 ? 'daily' : 'once', date: form.date, startTime: form.startTime, endTime: form.endTime, notify, createdAt: new Date().toISOString() })
    if (notify) {
      try { await this.syncMessageToCloud(item, config) } catch (e) { store.updateMessage(item.id, { notify: false }); noticeFailed = true }
    }
    this.setData({ creatingMessage: false })
    this.refreshMessages()
    wx.showToast({ title: noticeFailed ? '已保存，通知未开启' : '留言已添加', icon: 'none' })
  },
  removeMessage(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({ title: '删除留言', content: '确认删除这条留言吗？', success: result => { if (result.confirm) { store.removeMessage(id); this.refreshMessages(); if (wx.cloud && this.data.cloudNoticeAvailable) wx.cloud.callFunction({ name: 'reminders', data: { action: 'remove', localId: id } }) } } })
  },
  changeMonth(e) { store.saveCurrentMonth(e.detail.value); this.setData({ month: e.detail.value }); this.refresh() },
  refresh() {
    const { month } = this.data
    const summary = store.summarize(month)
    const budget = Number(store.getSettings().budget || 0)
    const progress = budget ? Math.min(100, Math.round(summary.total / budget * 1000) / 10) : 0
    const max = Math.max(1, ...Object.values(summary.byDay))
    const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()
    const bars = Array.from({ length: days }, (_, i) => ({ day: i + 1, label: [1, 6, 11, 16, 21, 26, days].includes(i + 1) ? i + 1 : '', height: Math.max(3, Math.round((summary.byDay[i + 1] || 0) / max * 100)) }))
    const cats = Object.fromEntries(store.categories.map(c => [c.name, c]))
    summary.byCategory = summary.byCategory.map(item => ({ ...item, amountText: money(item.amount) }))
    const recent = summary.bills.slice(0, 4).map(item => ({ ...item, ...(cats[item.category] || cats['其他']), amountText: store.amountText(item) }))
    this.setData({ summary, recent, bars, monthLabel: `${Number(month.slice(0, 4))}年${Number(month.slice(5, 7))}月`, totalText: money(summary.total), budgetText: money(budget), remainingText: money(Math.max(0, budget - summary.total)), progress, hint: progress > 100 ? '本月已经超出预算' : '合理规划，继续加油！' })
  },
  aiImport() { wx.navigateTo({ url: `/pages/import/import?month=${this.data.month}` }) },
  openEdit(data = {}, image = '') { wx.navigateTo({ url: `/pages/edit/edit?month=${encodeURIComponent(this.data.month)}&merchant=${encodeURIComponent(data.merchant || '')}&amount=${data.amount || ''}&category=${encodeURIComponent(data.category || '')}&image=${encodeURIComponent(image)}` }) },
  addManual() { this.openEdit() },
  goProjects() { wx.navigateTo({ url: '/pages/projects/projects' }) },
  goAnalysis() { wx.switchTab({ url: '/pages/analysis/analysis' }) },
  goBills() { wx.switchTab({ url: '/pages/bills/bills' }) }
})
