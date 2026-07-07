const store = require('../../utils/store')

Page({
  data: { month: store.getCurrentMonth() },
  onShow() {
    this.setData({ month: store.getCurrentMonth() })
    this.load()
  },
  changeMonth(e) {
    store.saveCurrentMonth(e.detail.value)
    this.setData({ month: e.detail.value })
    this.load()
  },
  load() {
    const s = store.summarize(this.data.month)
    const budget = Number(store.getSettings().budget || 0)
    const categories = s.byCategory.sort((a, b) => b.amount - a.amount)
    const top = categories[0]
    let advice = '记录越完整，分析越准确。坚持记下每一笔小支出吧。'
    if (s.total > budget && budget) advice = `本月已超出预算 ¥${(s.total - budget).toFixed(2)}，可以优先检查高频非必要消费。`
    else if (top) advice = `${top.name}是本月最大的支出类别，占 ${top.percent}%。如果想节省，可以先从这里看看。`
    this.setData({ total: s.total.toFixed(2), count: s.bills.length, categories: categories.map(v => ({ ...v, amountText: v.amount.toFixed(2) })), advice })
  }
})
