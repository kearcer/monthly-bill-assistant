const store = require('../../utils/store')

function money(value) { return Number(value || 0).toFixed(2) }
function formatBill(bill) { return { ...bill, amountText: store.amountText(bill) } }
function modeOf(project) { return project.mode || (project.category ? 'category' : 'linked') }

Page({
  data: {
    project: null,
    developerMode: false,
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
      project, developerMode: !!store.getSettings().developerMode, mode, total: money(s.total), budget: unlimited ? '无限' : `¥${money(budget)}`, remaining: unlimited ? '无限' : `¥${money(Math.max(0, budget - s.total))}`,
      count: s.bills.length, progress, budgetUsedText: unlimited ? '无限预算，不计算使用率' : `预算使用 ${progress}%`,
      categories: s.byCategory.sort((a, b) => b.amount - a.amount).map(v => ({ ...v, amountText: money(v.amount) })),
      bills: s.bills.map(formatBill)
    })
  },
  manual() { wx.navigateTo({ url: `/pages/edit/edit?projectId=${this.id}` }) },
  aiImport() { wx.navigateTo({ url: `/pages/import/import?projectId=${this.id}` }) },
  changeEndDate(e) {
    const end = e.detail.value
    const project = this.data.project
    if (end < project.start) return wx.showToast({ title: '不能早于开始日期', icon: 'none' })
    const linkedDays = store.getBills().filter(item => item.projectId === this.id).map(item => item.date.slice(0, 10))
    const latestLinkedDay = linkedDays.length ? linkedDays.sort().pop() : ''
    if (latestLinkedDay > end) {
      return wx.showModal({ title: '无法提前到期', content: `专项中还有 ${latestLinkedDay} 的账单，请先恢复或修改这些账单。`, showCancel: false })
    }
    store.updateProject(this.id, { end })
    this.load()
    wx.showToast({ title: '到期日期已修改' })
  },
  operateBill(e) {
    const id = e.currentTarget.dataset.id
    const bill = this.data.bills.find(item => item.id === id)
    if (!bill) return wx.showToast({ title: '账单不存在', icon: 'none' })
    const actions = []
    if (this.data.developerMode) actions.push({ name: '修改账单', run: () => wx.navigateTo({ url: `/pages/edit/edit?id=${encodeURIComponent(id)}` }) })
    if (bill.projectId === this.id) actions.push({ name: '恢复到原来账单', run: () => this.restoreBill(id) })
    actions.push({ name: '删除账单', run: () => this.removeBill(id) })
    wx.showActionSheet({ itemList: actions.map(item => item.name), success: res => actions[res.tapIndex].run() })
  },
  restoreBill(id) {
    wx.showModal({
      title: '恢复到原来账单',
      content: '恢复后，这笔账单会从专项中移除并回到普通账单。',
      success: r => {
        if (!r.confirm) return
        const result = store.unlinkBillFromProject(id, this.id)
        wx.showToast({ title: result.ok ? '已恢复' : result.message, icon: 'none' })
        if (result.ok) this.load()
      }
    })
  },
  removeBill(id) {
    wx.showModal({
      title: '删除账单',
      content: '删除后会暂存到我的-垃圾桶，确认删除吗？',
      success: r => {
        if (!r.confirm) return
        store.removeBill(id)
        this.load()
      }
    })
  },
  openSourceImport() {
    const project = this.data.project
    const mode = modeOf(project)
    const sourceBills = store.generalBills()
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
