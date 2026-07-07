const store = require('../../utils/store')

function formatBill(cats, bill) {
  return { ...bill, ...(cats[bill.category] || cats['其他']), amountText: Number(bill.amount).toFixed(2) }
}

Page({
  data: {
    month: store.getCurrentMonth(),
    bills: [],
    allBills: [],
    categories: ['全部'].concat(store.categories.map(v => v.name)),
    categoryIndex: 0,
    keyword: '',
    minAmount: '',
    maxAmount: ''
  },
  onShow() { this.setData({ month: store.getCurrentMonth() }); this.load() },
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
  add() { wx.navigateTo({ url: '/pages/edit/edit' }) },
  remove(e) {
    wx.showModal({
      title: '删除账单',
      content: '删除后无法恢复，确认删除吗？',
      success: r => {
        if (r.confirm) {
          store.removeBill(e.currentTarget.dataset.id)
          this.load()
        }
      }
    })
  }
})
