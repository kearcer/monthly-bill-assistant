const store = require('../../utils/store')

function money(value) { return Number(value || 0).toFixed(2) }
function formatBill(bill) { return { ...bill, amountText: money(bill.amount) } }

Page({
  data: {
    project: null,
    importing: false,
    importKeyword: '',
    importCategoryIndex: 0,
    importCategories: ['全部'].concat(store.categories.map(v => v.name)),
    sourceBills: [],
    sourceVisibleBills: []
  },
  onLoad(q) { this.id = q.id },
  onShow() { this.load() },
  noop() {},
  load() {
    const project = store.getProject(this.id)
    if (!project) return wx.navigateBack()
    const s = store.projectSummary(project)
    const budget = Number(project.budget)
    const progress = budget ? Math.min(100, Math.round(s.total / budget * 1000) / 10) : 0
    const mode = project.mode === 'all' ? '阶段内全部账单' : project.category ? `阶段内${project.category}` : '仅统计关联账单'
    this.setData({
      project, mode, total: money(s.total), budget: money(budget), remaining: money(Math.max(0, budget - s.total)),
      count: s.bills.length, progress,
      categories: s.byCategory.sort((a, b) => b.amount - a.amount).map(v => ({ ...v, amountText: money(v.amount) })),
      bills: s.bills.map(formatBill)
    })
  },
  manual() { wx.navigateTo({ url: `/pages/edit/edit?projectId=${this.id}` }) },
  aiImport() { wx.navigateTo({ url: `/pages/import/import?projectId=${this.id}` }) },
  openSourceImport() {
    const project = this.data.project
    const sourceBills = store.getBills()
      .filter(item => item.date.slice(0, 10) >= project.start && item.date.slice(0, 10) <= project.end)
      .map(formatBill)
    this.setData({ importing: true, sourceBills, importKeyword: '', importCategoryIndex: 0 }, () => this.filterSourceBills())
  },
  closeSourceImport() { this.setData({ importing: false }) },
  inputImportKeyword(e) { this.setData({ importKeyword: e.detail.value }, () => this.filterSourceBills()) },
  changeImportCategory(e) { this.setData({ importCategoryIndex: Number(e.detail.value) }, () => this.filterSourceBills()) },
  filterSourceBills() {
    const category = this.data.importCategories[this.data.importCategoryIndex]
    const keyword = this.data.importKeyword.trim().toLowerCase()
    const sourceVisibleBills = this.data.sourceBills.filter(item => {
      const text = `${item.merchant} ${item.category} ${item.note || ''}`.toLowerCase()
      return (category === '全部' || item.category === category) && (!keyword || text.includes(keyword))
    })
    this.setData({ sourceVisibleBills })
  },
  linkSourceBill(e) {
    const result = store.linkBillToProject(e.currentTarget.dataset.id, this.id)
    wx.showToast({ title: result.ok ? '已导入专项' : result.message, icon: 'none' })
    this.load()
    this.openSourceImport()
  }
})
