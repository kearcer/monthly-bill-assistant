const store = require('../../utils/store')

function money(value) { return Number(value || 0).toFixed(2) }
function formatBill(bill) { return { ...bill, amountText: money(bill.amount) } }
function modeOf(project) { return project.mode || (project.category ? 'category' : 'linked') }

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
    const unlimited = !budget
    const progress = budget ? Math.min(100, Math.round(s.total / budget * 1000) / 10) : 0
    const mode = project.mode === 'all' ? '阶段内全部账单' : project.category ? `阶段内${project.category}` : '仅统计关联账单'
    this.setData({
      project, mode, total: money(s.total), budget: unlimited ? '无限' : `¥${money(budget)}`, remaining: unlimited ? '无限' : `¥${money(Math.max(0, budget - s.total))}`,
      count: s.bills.length, progress, budgetUsedText: unlimited ? '无限预算，不计算使用率' : `预算使用 ${progress}%`,
      categories: s.byCategory.sort((a, b) => b.amount - a.amount).map(v => ({ ...v, amountText: money(v.amount) })),
      bills: s.bills.map(formatBill)
    })
  },
  manual() { wx.navigateTo({ url: `/pages/edit/edit?projectId=${this.id}` }) },
  aiImport() { wx.navigateTo({ url: `/pages/import/import?projectId=${this.id}` }) },
  openSourceImport() {
    const project = this.data.project
    const mode = modeOf(project)
    const sourceBills = store.getBills()
      .filter(item => mode !== 'category' || item.category === project.category)
      .map(item => {
        const day = item.date.slice(0, 10)
        return { ...formatBill(item), outOfRange: day < project.start || day > project.end }
      })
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
    const id = e.currentTarget.dataset.id
    const bill = this.data.sourceBills.find(item => item.id === id)
    if (!bill) return wx.showToast({ title: '账单不存在', icon: 'none' })
    if (bill.outOfRange) {
      return wx.showModal({
        title: '账单不在阶段内',
        content: '导入后会自动扩展专项开始/结束日期，确认继续吗？',
        success: r => { if (r.confirm) this.linkBillAndMaybeExtend(bill) }
      })
    }
    this.linkBillAndMaybeExtend(bill)
  },
  linkBillAndMaybeExtend(bill) {
    const day = bill.date.slice(0, 10)
    const project = this.data.project
    if (day < project.start || day > project.end) store.updateProject(this.id, { start: day < project.start ? day : project.start, end: day > project.end ? day : project.end })
    const result = store.linkBillToProject(bill.id, this.id)
    wx.showToast({ title: result.ok ? '已导入专项' : result.message, icon: 'none' })
    this.load()
    this.openSourceImport()
  }
})
