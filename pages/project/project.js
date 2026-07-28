const store = require('../../utils/store')
const { SORT_OPTIONS, sortBills } = require('../../utils/bill-sort')

function money(value) { return Number(value || 0).toFixed(2) }
function formatBill(bill) { return { ...bill, amountText: store.amountText(bill) } }
function modeOf(project) { return project.mode || (project.category ? 'category' : 'linked') }
function searchable(value) { return String(value || '').toLowerCase().replace(/\s+/g, '') }
function clippedText(ctx, value, maxWidth) {
  const text = String(value || '')
  if (ctx.measureText(text).width <= maxWidth) return text
  let result = text
  while (result && ctx.measureText(`${result}…`).width > maxWidth) result = result.slice(0, -1)
  return `${result}…`
}
function canvasText(ctx, value, x, y, size, color, align = 'left') {
  ctx.setFontSize(size)
  ctx.setFillStyle(color)
  ctx.setTextAlign(align)
  ctx.fillText(String(value), x, y)
}

Page({
  data: {
    project: null,
    developerMode: false,
    importing: false,
    importKeyword: '',
    importCategoryIndex: 0,
    importCategories: ['全部'].concat(store.categories.map(v => v.name)),
    sourceBills: [],
    sourceVisibleBills: [],
    sortOptions: SORT_OPTIONS,
    sortIndex: 0,
    manageMode: false,
    selectedIds: [],
    sharing: false,
    shareCanvasWidth: 1,
    shareCanvasHeight: 1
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
      bills: sortBills(s.bills.map(item => ({ ...formatBill(item), selected: false })), this.data.sortIndex), manageMode: false, selectedIds: []
    })
  },
  changeBillSort(e) { this.setData({ sortIndex: Number(e.detail.value) }, () => this.load()) },
  manual() { wx.navigateTo({ url: `/pages/edit/edit?projectId=${this.id}` }) },
  aiImport() { wx.navigateTo({ url: `/pages/import/import?projectId=${this.id}` }) },
  shareProject() {
    if (this.data.sharing) return
    wx.showModal({
      title: '导出账单图片',
      content: '图片会包含专项汇总和全部账单明细，并保存到手机相册。',
      confirmText: '导出图片',
      success: result => { if (result.confirm) this.generateShareImage() }
    })
  },
  shareBill(id) {
    if (this.data.sharing) return
    const bill = this.data.bills.find(item => item.id === id)
    if (!bill) return wx.showToast({ title: '账单不存在', icon: 'none' })
    wx.showModal({
      title: '保存账单图片',
      content: '会把这笔专项账单的完整信息保存成图片到手机相册。',
      confirmText: '保存图片',
      success: result => { if (result.confirm) this.generateBillImage(bill) }
    })
  },
  generateShareImage() {
    const width = 750
    const billsHeight = this.data.bills.reduce((sum, item) => sum + (item.note ? 112 : 88), 0)
    const height = 700 + this.data.categories.length * 48 + billsHeight
    this.setData({ sharing: true, shareCanvasWidth: width, shareCanvasHeight: height }, () => {
      wx.showLoading({ title: '正在生成' })
      try { this.drawShareImage(width, height) } catch (error) { this.shareImageFailed(error) }
    })
  },
  generateBillImage(bill) {
    const width = 750
    const noteRows = bill.note ? Math.max(1, Math.ceil(String(bill.note).length / 18)) : 0
    const height = 560 + noteRows * 34
    this.setData({ sharing: true, shareCanvasWidth: width, shareCanvasHeight: height }, () => {
      wx.showLoading({ title: '正在生成' })
      try { this.drawBillImage(width, height, bill) } catch (error) { this.shareImageFailed(error) }
    })
  },
  drawShareImage(width, height) {
    const ctx = wx.createCanvasContext('projectShareCanvas', this)
    const margin = 48
    const contentWidth = width - margin * 2
    ctx.setFillStyle('#f4f8ff')
    ctx.fillRect(0, 0, width, height)
    ctx.setFillStyle('#ffffff')
    ctx.fillRect(28, 28, width - 56, height - 56)
    canvasText(ctx, this.data.project.name, margin, 92, 42, '#101828')
    canvasText(ctx, `${this.data.project.start} 至 ${this.data.project.end} · ${this.data.mode}`, margin, 132, 22, '#667085')
    canvasText(ctx, '阶段总支出', margin, 194, 22, '#667085')
    canvasText(ctx, `¥${this.data.total}`, margin, 240, 54, '#101828')
    const metricWidth = contentWidth / 3
    const metrics = [['预算', this.data.budget], ['剩余', this.data.remaining], ['账单', `${this.data.count} 笔`]]
    metrics.forEach((item, index) => {
      const x = margin + metricWidth * index
      canvasText(ctx, item[0], x, 292, 20, '#98a2b3')
      canvasText(ctx, item[1], x, 326, 25, index === 1 ? '#087443' : '#344054')
    })
    let y = 390
    ctx.beginPath()
    ctx.setStrokeStyle('#e4e7ec')
    ctx.moveTo(margin, y)
    ctx.lineTo(width - margin, y)
    ctx.stroke()
    canvasText(ctx, '分类构成', margin, y + 42, 28, '#101828')
    y += 76
    if (this.data.categories.length) {
      this.data.categories.forEach(item => {
        canvasText(ctx, `${item.icon}  ${item.name}`, margin, y, 23, '#344054')
        canvasText(ctx, `¥${item.amountText} · ${item.percent}%`, width - margin, y, 23, '#344054', 'right')
        y += 48
      })
    } else {
      canvasText(ctx, '暂无分类支出', margin, y, 22, '#98a2b3')
      y += 48
    }
    ctx.beginPath()
    ctx.setStrokeStyle('#e4e7ec')
    ctx.moveTo(margin, y)
    ctx.lineTo(width - margin, y)
    ctx.stroke()
    canvasText(ctx, '账单明细', margin, y + 44, 28, '#101828')
    y += 82
    if (!this.data.bills.length) {
      canvasText(ctx, '暂无账单', margin, y, 22, '#98a2b3')
    } else {
      this.data.bills.forEach(item => {
        ctx.setFontSize(25)
        canvasText(ctx, clippedText(ctx, item.merchant || '未知商户', contentWidth - 190), margin, y, 25, '#101828')
        canvasText(ctx, item.amountText, width - margin, y, 25, item.type === '收入' ? '#087443' : '#d92d20', 'right')
        canvasText(ctx, `${item.date} · ${item.category} · ${item.type || '支出'}`, margin, y + 34, 20, '#667085')
        if (item.note) {
          ctx.setFontSize(20)
          canvasText(ctx, clippedText(ctx, `备注：${item.note}`, contentWidth), margin, y + 64, 20, '#667085')
        }
        y += item.note ? 112 : 88
        ctx.beginPath()
        ctx.setStrokeStyle('#edf0f4')
        ctx.moveTo(margin, y - 22)
        ctx.lineTo(width - margin, y - 22)
        ctx.stroke()
      })
    }
    canvasText(ctx, '月度账单助手 · 专项账单', width / 2, height - 62, 20, '#98a2b3', 'center')
    ctx.draw(false, () => {
      wx.canvasToTempFilePath({
        canvasId: 'projectShareCanvas', width, height, destWidth: width, destHeight: height, fileType: 'png',
        success: result => this.openShareImage(result.tempFilePath),
        fail: error => this.shareImageFailed(error)
      }, this)
    })
  },
  drawBillImage(width, height, bill) {
    const ctx = wx.createCanvasContext('projectShareCanvas', this)
    const margin = 48
    const cardX = 28
    const cardY = 28
    const cardWidth = width - 56
    const labelColor = '#667085'
    const valueColor = '#101828'
    let y = 98
    ctx.setFillStyle('#f4f8ff')
    ctx.fillRect(0, 0, width, height)
    ctx.setFillStyle('#ffffff')
    ctx.fillRect(cardX, cardY, cardWidth, height - 56)
    canvasText(ctx, this.data.project.name, margin, y, 40, '#101828')
    canvasText(ctx, '专项账单明细', width - margin, y, 22, '#667085', 'right')
    y += 44
    canvasText(ctx, `${this.data.project.start} 至 ${this.data.project.end} · ${this.data.mode}`, margin, y, 22, '#667085')
    y += 70
    canvasText(ctx, bill.merchant || '未知商户', margin, y, 38, valueColor)
    canvasText(ctx, bill.amountText, width - margin, y, 38, bill.type === '收入' ? '#087443' : '#d92d20', 'right')
    y += 34
    ctx.beginPath()
    ctx.setStrokeStyle('#e4e7ec')
    ctx.moveTo(margin, y)
    ctx.lineTo(width - margin, y)
    ctx.stroke()
    y += 52
    const fields = [
      ['交易时间', bill.date],
      ['收支类型', bill.type || '支出'],
      ['分类', bill.category],
      ['所属专项', this.data.project.name],
      ['专项阶段', `${this.data.project.start} 至 ${this.data.project.end}`]
    ]
    fields.forEach(item => {
      canvasText(ctx, item[0], margin, y, 22, labelColor)
      ctx.setFontSize(25)
      canvasText(ctx, clippedText(ctx, item[1], width - margin * 2 - 160), margin + 160, y, 25, valueColor)
      y += 54
    })
    if (bill.note) {
      canvasText(ctx, '备注', margin, y, 22, labelColor)
      const chars = [...String(bill.note)]
      const lines = []
      while (chars.length) lines.push(chars.splice(0, 18).join(''))
      lines.forEach((line, index) => canvasText(ctx, line, margin + 160, y + index * 34, 25, valueColor))
      y += lines.length * 34 + 20
    }
    ctx.beginPath()
    ctx.setStrokeStyle('#e4e7ec')
    ctx.moveTo(margin, height - 112)
    ctx.lineTo(width - margin, height - 112)
    ctx.stroke()
    canvasText(ctx, `导出时间 ${new Date().toLocaleString()}`, margin, height - 72, 20, '#98a2b3')
    canvasText(ctx, '月度账单助手', width - margin, height - 72, 20, '#98a2b3', 'right')
    ctx.draw(false, () => {
      wx.canvasToTempFilePath({
        canvasId: 'projectShareCanvas', width, height, destWidth: width, destHeight: height, fileType: 'png',
        success: result => this.openShareImage(result.tempFilePath),
        fail: error => this.shareImageFailed(error)
      }, this)
    })
  },
  shareImageFailed(error) {
    wx.hideLoading()
    this.setData({ sharing: false })
    wx.showModal({ title: '长图生成失败', content: error && error.errMsg ? error.errMsg : '请稍后重试或在真机中导出。', showCancel: false })
  },
  openShareImage(path) {
    wx.hideLoading()
    this.setData({ sharing: false })
    this.saveShareImage(path)
  },
  saveShareImage(path) {
    wx.showLoading({ title: '正在保存' })
    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: () => { wx.hideLoading(); wx.showToast({ title: '已保存到相册' }) },
      fail: error => {
        wx.hideLoading()
        const denied = /auth deny|auth denied/.test((error && error.errMsg) || '')
        wx.showModal({
          title: denied ? '需要相册权限' : '保存失败',
          content: denied ? '请在设置中允许保存到相册。' : ((error && error.errMsg) || '请稍后重试。'),
          confirmText: denied ? '去设置' : '知道了', showCancel: denied,
          success: result => { if (denied && result.confirm) wx.openSetting() }
        })
      }
    })
  },
  changeStartDate(e) {
    const start = e.detail.value
    const project = this.data.project
    if (start > project.end) return wx.showToast({ title: '不能晚于结束日期', icon: 'none' })
    const linkedDays = store.getBills().filter(item => item.projectId === this.id).map(item => item.date.slice(0, 10))
    const earliestLinkedDay = linkedDays.length ? linkedDays.sort()[0] : ''
    if (earliestLinkedDay && start > earliestLinkedDay) {
      return wx.showModal({ title: '无法推迟开始时间', content: `专项中还有 ${earliestLinkedDay} 的账单，请先还原或修改这些账单。`, showCancel: false })
    }
    store.updateProject(this.id, { start })
    this.load()
    wx.showToast({ title: '开始日期已修改' })
  },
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
    if (this.justLongPressed) return
    const id = e.currentTarget.dataset.id
    if (this.data.manageMode) return this.toggleBillSelection(id)
    const bill = this.data.bills.find(item => item.id === id)
    if (!bill) return wx.showToast({ title: '账单不存在', icon: 'none' })
    const actions = []
    actions.push({ name: '保存成图片', run: () => this.shareBill(id) })
    if (this.data.developerMode) actions.push({ name: '修改账单', run: () => wx.navigateTo({ url: `/pages/edit/edit?id=${encodeURIComponent(id)}` }) })
    if (bill.projectId === this.id) actions.push({ name: '恢复到原来账单', run: () => this.restoreBill(id) })
    actions.push({ name: '删除账单', run: () => this.removeBill(id) })
    wx.showActionSheet({ itemList: actions.map(item => item.name), success: res => actions[res.tapIndex].run() })
  },
  editBill(e) {
    if (!this.data.developerMode) return
    wx.navigateTo({ url: `/pages/edit/edit?id=${encodeURIComponent(e.currentTarget.dataset.id)}` })
  },
  startManage(e) {
    const id = e.currentTarget.dataset.id
    this.justLongPressed = true
    setTimeout(() => { this.justLongPressed = false }, 400)
    this.setData({ manageMode: true, selectedIds: [id], bills: this.data.bills.map(item => ({ ...item, selected: item.id === id })) })
  },
  toggleBillSelection(id) {
    const selected = new Set(this.data.selectedIds)
    if (selected.has(id)) selected.delete(id)
    else selected.add(id)
    const selectedIds = this.data.bills.filter(item => selected.has(item.id)).map(item => item.id)
    this.setData({ selectedIds, bills: this.data.bills.map(item => ({ ...item, selected: selected.has(item.id) })) })
  },
  finishManage() {
    this.setData({ manageMode: false, selectedIds: [], bills: this.data.bills.map(item => ({ ...item, selected: false })) })
  },
  moveBill(e) {
    const id = e.currentTarget.dataset.id
    const step = Number(e.currentTarget.dataset.step)
    const bills = this.data.bills.slice()
    const index = bills.findIndex(item => item.id === id)
    const target = index + step
    if (index < 0 || target < 0 || target >= bills.length) return
    const moved = bills[index]
    bills[index] = bills[target]
    bills[target] = moved
    this.setData({ bills })
    store.updateProject(this.id, { billOrder: bills.map(item => item.id) })
  },
  batchRestore() {
    const restorable = this.data.bills.filter(item => item.selected && item.projectId === this.id)
    if (!restorable.length) return wx.showToast({ title: '所选账单已在总账中', icon: 'none' })
    wx.showModal({
      title: '批量还原账单',
      content: `确认将 ${restorable.length} 笔账单还原到总账吗？`,
      success: result => {
        if (!result.confirm) return
        if (modeOf(this.data.project) !== 'linked') {
          const excludedBillIds = [...new Set([...(this.data.project.excludedBillIds || []), ...restorable.map(item => item.id)])]
          store.updateProject(this.id, { excludedBillIds })
        }
        store.unlinkBillsFromProject(restorable.map(item => item.id), this.id)
        this.load()
        wx.showToast({ title: `已还原${restorable.length}笔` })
      }
    })
  },
  batchDelete() {
    if (!this.data.selectedIds.length) return wx.showToast({ title: '请先选择账单', icon: 'none' })
    wx.showModal({
      title: '批量删除账单',
      content: `所选 ${this.data.selectedIds.length} 笔账单会进入垃圾桶，确认删除吗？`,
      success: result => {
        if (!result.confirm) return
        const count = store.removeBills(this.data.selectedIds)
        this.load()
        wx.showToast({ title: `已删除${count}笔` })
      }
    })
  },
  batchEdit() {
    if (!this.data.developerMode) return
    if (this.data.selectedIds.length !== 1) return wx.showToast({ title: '请选择一笔账单', icon: 'none' })
    wx.navigateTo({ url: `/pages/edit/edit?id=${encodeURIComponent(this.data.selectedIds[0])}` })
  },
  batchMerge() {
    const selected = this.data.bills.filter(item => item.selected)
    if (selected.length < 2) return wx.showToast({ title: '请至少选择两笔', icon: 'none' })
    if (new Set(selected.map(item => item.type === '收入' ? '收入' : '支出')).size > 1) return wx.showToast({ title: '收支类型必须相同', icon: 'none' })
    wx.showModal({
      title: '合并账单',
      content: `将 ${selected.length} 笔账单金额合并，原账单会进入垃圾桶。确认继续吗？`,
      success: result => {
        if (!result.confirm) return
        const ids = selected.map(item => item.id)
        const merged = store.mergeBills(ids, this.id)
        if (!merged.ok) return wx.showToast({ title: merged.message, icon: 'none' })
        const selectedIds = new Set(ids)
        const order = []
        this.data.bills.forEach(item => {
          if (!selectedIds.has(item.id)) return order.push(item.id)
          if (!order.includes(merged.bill.id)) order.push(merged.bill.id)
        })
        store.updateProject(this.id, { billOrder: order })
        this.load()
        wx.showToast({ title: `已合并${selected.length}笔` })
      }
    })
  },
  restoreBill(id) {
    wx.showModal({
      title: '恢复到原来账单',
      content: '恢复后，这笔账单会从专项中移除并回到普通账单。',
      success: r => {
        if (!r.confirm) return
        const result = store.unlinkBillFromProject(id, this.id)
        if (result.ok && modeOf(this.data.project) !== 'linked') {
          const excludedBillIds = [...new Set([...(this.data.project.excludedBillIds || []), id])]
          store.updateProject(this.id, { excludedBillIds })
        }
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
  inputImportKeyword(e) {
    const importKeyword = e.detail.value || ''
    this.setData({ importKeyword, sourceVisibleBills: this.visibleSourceBills(importKeyword, this.data.importCategoryIndex) })
  },
  changeImportCategory(e) {
    const importCategoryIndex = Number(e.detail.value)
    this.setData({ importCategoryIndex, sourceVisibleBills: this.visibleSourceBills(this.data.importKeyword, importCategoryIndex) })
  },
  visibleSourceBills(keywordValue, categoryIndex) {
    const category = this.data.importCategories[Number(categoryIndex) || 0]
    const keyword = searchable(keywordValue)
    return this.data.sourceBills.filter(item => {
      const text = searchable([item.merchant, item.category, item.note, item.date, item.type, item.amount, item.amountText].join(' '))
      return (category === '全部' || item.category === category) && (!keyword || text.indexOf(keyword) >= 0)
    })
  },
  filterSourceBills() {
    const sourceVisibleBills = this.visibleSourceBills(this.data.importKeyword, this.data.importCategoryIndex)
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
    if (result.ok && (project.excludedBillIds || []).includes(bill.id)) store.updateProject(this.id, { excludedBillIds: project.excludedBillIds.filter(id => id !== bill.id) })
    wx.showToast({ title: result.ok ? '已导入专项' : result.message, icon: 'none' })
    this.load()
    this.openSourceImport()
  }
})
