const store = require('../../utils/store')

function money(value) { const parts = (Math.round(Number(value || 0) * 100) / 100).toFixed(2).split('.'); return `${parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${parts[1]}` }
const DEFAULT_SECTIONS = { summary: true, actions: false, categories: false, trend: false, recent: false }

Page({
  data: {
    month: store.getCurrentMonth(), monthLabel: '', summary: { byCategory: [] }, recent: [], bars: [],
    sections: DEFAULT_SECTIONS
  },
  onShow() {
    const settings = store.getSettings()
    this.setData({ month: store.getCurrentMonth(), sections: { ...DEFAULT_SECTIONS, ...(settings.homeSections || {}) } })
    this.refresh()
  },
  noop() {},
  toggleSection(e) {
    const key = e.currentTarget.dataset.key
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_SECTIONS, key)) return
    const sections = { ...this.data.sections, [key]: !this.data.sections[key] }
    this.setData({ sections })
    store.saveSettings({ homeSections: sections })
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
