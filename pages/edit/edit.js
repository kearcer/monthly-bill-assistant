const store = require('../../utils/store')
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
function nowTime() { const d = new Date(); return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}` }
function defaultDateInMonth(month) {
  if (!/^\d{4}-\d{2}$/.test(month || '')) return today()
  const now = new Date()
  const year = Number(month.slice(0, 4))
  const mon = Number(month.slice(5, 7))
  const lastDay = new Date(year, mon, 0).getDate()
  const day = year === now.getFullYear() && mon === now.getMonth() + 1 ? Math.min(now.getDate(), lastDay) : 1
  return `${month}-${String(day).padStart(2, '0')}`
}
Page({
  data: { billId: '', editing: false, merchant: '', amount: '', dateDay: today(), time: nowTime(), typeNames: ['支出', '收入'], typeIndex: 0, categoryNames: store.categories.map(v => v.name), categoryIndex: 5, image: '', projectId: '', projectName: '', projectCategory: '', projectStart: '', projectEnd: '' },
  onLoad(q) {
    if (q.id) {
      const bill = store.getBill(q.id)
      if (!bill) return wx.showModal({ title: '账单不存在', showCancel: false, success: () => wx.navigateBack() })
      const project = bill.projectId ? store.getProject(bill.projectId) : null
      const categoryIndex = this.data.categoryNames.indexOf(bill.category)
      const typeIndex = this.data.typeNames.indexOf(bill.type === '收入' ? '收入' : '支出')
      return this.setData({
        billId: bill.id, editing: true, merchant: bill.merchant || '', amount: String(bill.amount || ''), dateDay: (bill.date || '').slice(0, 10) || today(),
        time: (bill.date || '').slice(11, 19) || nowTime(), typeIndex: typeIndex < 0 ? 0 : typeIndex, categoryIndex: categoryIndex < 0 ? 5 : categoryIndex,
        projectId: bill.projectId || '', projectName: project ? project.name : '', projectCategory: project ? project.category : '', projectStart: project ? project.start : '', projectEnd: project ? project.end : ''
      })
    }
    const category = decodeURIComponent(q.category || '')
    const project = q.projectId ? store.getProject(q.projectId) : null
    const index = this.data.categoryNames.indexOf(category || (project && project.category))
    const dateDay = project && (today() < project.start || today() > project.end) ? project.start : defaultDateInMonth(decodeURIComponent(q.month || ''))
    this.setData({ merchant: decodeURIComponent(q.merchant || ''), amount: q.amount || '', dateDay, categoryIndex: index < 0 ? 5 : index, image: decodeURIComponent(q.image || ''), projectId: q.projectId || '', projectName:project?project.name:'', projectCategory:project?project.category:'', projectStart:project?project.start:'', projectEnd:project?project.end:'' })
  },
  inputMerchant(e){this.setData({merchant:e.detail.value})}, inputAmount(e){this.setData({amount:e.detail.value})},
  changeDate(e){this.setData({dateDay:e.detail.value})}, inputTime(e){this.setData({time:e.detail.value})}, changeType(e){this.setData({typeIndex:Number(e.detail.value)})}, changeCategory(e){this.setData({categoryIndex:Number(e.detail.value)})},
  save() {
    const amount = Number(this.data.amount)
    if (!this.data.merchant.trim() || !amount || amount < 0) return wx.showToast({ title:'请填写有效的商户和金额', icon:'none' })
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(this.data.time)) return wx.showToast({ title:'时间格式应为 HH:mm:ss', icon:'none' })
    if (this.data.projectId && (this.data.dateDay < this.data.projectStart || this.data.dateDay > this.data.projectEnd)) return wx.showToast({ title:'日期不在专项阶段内', icon:'none' })
    if (this.data.projectCategory && this.data.categoryNames[this.data.categoryIndex] !== this.data.projectCategory) return wx.showToast({ title:`分类必须是${this.data.projectCategory}`, icon:'none' })
    const bill = { merchant:this.data.merchant.trim(), amount, type:this.data.typeNames[this.data.typeIndex], date:`${this.data.dateDay} ${this.data.time}`, category:this.data.categoryNames[this.data.categoryIndex] }
    if (this.data.projectId) bill.projectId = this.data.projectId
    if (this.data.billId) {
      const result = store.updateBill(this.data.billId, bill)
      if (!result.ok) return wx.showToast({ title: result.message, icon:'none' })
    } else store.addBill(bill)
    wx.showToast({title:this.data.billId?'已修改':'已保存'}); setTimeout(() => wx.navigateBack(), 450)
  }
})
