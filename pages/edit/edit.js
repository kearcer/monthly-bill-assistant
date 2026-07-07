const store = require('../../utils/store')
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }
function nowTime() { const d = new Date(); return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}` }
Page({
  data: { merchant: '', amount: '', dateDay: today(), time: nowTime(), categoryNames: store.categories.map(v => v.name), categoryIndex: 5, image: '', projectId: '', projectName: '', projectCategory: '', projectStart: '', projectEnd: '' },
  onLoad(q) {
    const category = decodeURIComponent(q.category || '')
    const project = q.projectId ? store.getProject(q.projectId) : null
    const index = this.data.categoryNames.indexOf(category || (project && project.category))
    const dateDay = project && (today() < project.start || today() > project.end) ? project.start : today()
    this.setData({ merchant: decodeURIComponent(q.merchant || ''), amount: q.amount || '', dateDay, categoryIndex: index < 0 ? 5 : index, image: decodeURIComponent(q.image || ''), projectId: q.projectId || '', projectName:project?project.name:'', projectCategory:project?project.category:'', projectStart:project?project.start:'', projectEnd:project?project.end:'' })
  },
  inputMerchant(e){this.setData({merchant:e.detail.value})}, inputAmount(e){this.setData({amount:e.detail.value})},
  changeDate(e){this.setData({dateDay:e.detail.value})}, inputTime(e){this.setData({time:e.detail.value})}, changeCategory(e){this.setData({categoryIndex:Number(e.detail.value)})},
  save() {
    const amount = Number(this.data.amount)
    if (!this.data.merchant.trim() || !amount || amount < 0) return wx.showToast({ title:'请填写有效的商户和金额', icon:'none' })
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(this.data.time)) return wx.showToast({ title:'时间格式应为 HH:mm:ss', icon:'none' })
    if (this.data.projectId && (this.data.dateDay < this.data.projectStart || this.data.dateDay > this.data.projectEnd)) return wx.showToast({ title:'日期不在专项阶段内', icon:'none' })
    if (this.data.projectCategory && this.data.categoryNames[this.data.categoryIndex] !== this.data.projectCategory) return wx.showToast({ title:`分类必须是${this.data.projectCategory}`, icon:'none' })
    const bill = { merchant:this.data.merchant.trim(), amount, date:`${this.data.dateDay} ${this.data.time}`, category:this.data.categoryNames[this.data.categoryIndex] }
    if (this.data.projectId) bill.projectId = this.data.projectId
    store.addBill(bill)
    wx.showToast({title:'已保存'}); setTimeout(() => wx.navigateBack(), 450)
  }
})
