const store = require('../../utils/store')

function formatBill(cats, bill) {
  return { ...bill, ...(cats[bill.category] || cats['其他']), amountText: store.amountText(bill) }
}

Page({
  data: {
    month: store.getCurrentMonth(),
    bills: [],
    allBills: [],
    developerMode: false,
    categories: ['全部'].concat(store.categories.map(v => v.name)),
    categoryIndex: 0,
    keyword: '',
    minAmount: '',
    maxAmount: ''
  },
  onShow() { this.setData({ month: store.getCurrentMonth(), developerMode: !!store.getSettings().developerMode }); this.load() },
  changeMonth(e) { store.saveCurrentMonth(e.detail.value); this.setData({ month: e.detail.value }); this.load() },
  changeCategory(e) { this.setData({ categoryIndex: Number(e.detail.value) }, () => this.applyFilters()) },
  inputKeyword(e) { this.setData({ keyword: e.detail.value }, () => this.applyFilters()) },
  inputMinAmount(e) { this.setData({ minAmount: e.detail.value }, () => this.applyFilters()) },
  inputMaxAmount(e) { this.setData({ maxAmount: e.detail.value }, () => this.applyFilters()) },
  clearFilters() { this.setData({ categoryIndex: 0, keyword: '', minAmount: '', maxAmount: '' }, () => this.applyFilters()) },
  load() {
    const cats = Object.fromEntries(store.categories.map(v => [v.name, v]))
    const allBills = store.monthBills(this.data.month).map(v => formatBill(cats, v))
    this.setData({ allBills }, () => this.applyFilters())
  },
  applyFilters() {
    const category = this.data.categories[this.data.categoryIndex]
    const keyword = this.data.keyword.trim().toLowerCase()
    const minValue = Number(this.data.minAmount)
    const maxValue = Number(this.data.maxAmount)
    const min = this.data.minAmount === '' || !Number.isFinite(minValue) ? 0 : minValue
    const max = this.data.maxAmount === '' || !Number.isFinite(maxValue) ? Infinity : maxValue
    const bills = this.data.allBills.filter(item => {
      const matchCategory = category === '全部' || item.category === category
      const text = `${item.merchant} ${item.category} ${item.note || ''}`.toLowerCase()
      const amount = Number(item.amount)
      return matchCategory && (!keyword || text.includes(keyword)) && amount >= min && amount <= max
    })
    this.setData({ bills })
  },
  add() { wx.navigateTo({ url: `/pages/edit/edit?month=${encodeURIComponent(this.data.month)}` }) },
  operate(e) {
    const id = e.currentTarget.dataset.id
    const itemList = this.data.developerMode ? ['修改账单', '移动到专项', '删除账单'] : ['移动到专项', '删除账单']
    wx.showActionSheet({
      itemList,
      success: res => {
        if (this.data.developerMode) {
          if (res.tapIndex === 0) this.edit(id)
          if (res.tapIndex === 1) this.moveToProject(id)
          if (res.tapIndex === 2) this.remove(id)
          return
        }
        if (res.tapIndex === 0) this.moveToProject(id)
        if (res.tapIndex === 1) this.remove(id)
      }
    })
  },
  edit(id) { wx.navigateTo({ url: `/pages/edit/edit?id=${encodeURIComponent(id)}` }) },
  moveToProject(id) {
    const bill = this.data.allBills.find(item => item.id === id)
    if (!bill) return wx.showToast({ title: '账单不存在', icon: 'none' })
    const day = bill.date.slice(0, 10)
    const projects = store.getProjects().filter(item => {
      const mode = item.mode || (item.category ? 'category' : 'linked')
      return day >= item.start && day <= item.end && (mode !== 'category' || item.category === bill.category)
    })
    if (!projects.length) return wx.showToast({ title: '没有匹配的专项', icon: 'none' })
    wx.showActionSheet({
      itemList: projects.map(item => item.name),
      success: res => {
        const result = store.linkBillToProject(id, projects[res.tapIndex].id)
        wx.showToast({ title: result.ok ? '已移动到专项' : result.message, icon: 'none' })
        this.load()
      }
    })
  },
  remove(id) {
    wx.showModal({
      title: '删除账单',
      content: '删除后会暂存到我的-垃圾桶，确认删除吗？',
      success: r => {
        if (r.confirm) {
          store.removeBill(id)
          this.load()
        }
      }
    })
  }
})
