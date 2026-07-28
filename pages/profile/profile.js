const store = require('../../utils/store')

function backupText() { return JSON.stringify(store.exportAllData()) }

Page({
  data: { trashVisible: false, trash: [] },
  onShow() {
    const settings = store.getSettings()
    this.setData({ budget: settings.budget, developerMode: !!settings.developerMode, hasPassword: store.hasPassword(), trashCount: store.getTrash().length })
  },
  noop() {},
  saveBudget(e) {
    const budget = Number(e.detail.value)
    if (budget >= 0) { store.saveSettings({ budget }); wx.showToast({ title: '预算已保存' }) }
  },
  toggleDeveloperMode(e) {
    const developerMode = !!e.detail.value
    store.saveSettings({ developerMode })
    this.setData({ developerMode })
    wx.showToast({ title: developerMode ? '开发者模式已开启' : '开发者模式已关闭', icon: 'none' })
  },
  password() { wx.navigateTo({ url: '/pages/lock/lock?mode=' + (this.data.hasPassword ? 'change' : 'setup') }) },
  clearData() {
    wx.showModal({
      title: '清空全部账单',
      content: '账单会暂存到垃圾桶，可在垃圾桶中恢复或彻底删除。',
      success: r => { if (r.confirm) { const count = store.trashAllBills(); this.onShow(); wx.showToast({ title: `已移入${count}笔`, icon: 'none' }) } }
    })
  },
  openTrash() { this.setData({ trashVisible: true, trash: store.getTrash().map(item => ({ ...item, amountText: store.amountText(item) })) }) },
  closeTrash() { this.setData({ trashVisible: false }) },
  clearTrash() {
    if (!this.data.trash.length) return
    wx.showModal({
      title: '清空垃圾桶',
      content: '清空后将彻底删除垃圾桶中的全部项目，且无法恢复，确认继续吗？',
      success: r => {
        if (!r.confirm) return
        const count = store.clearTrash()
        this.openTrash()
        this.onShow()
        wx.showToast({ title: `已清空${count}项`, icon: 'none' })
      }
    })
  },
  restoreTrash(e) {
    const result = store.restoreBill(e.currentTarget.dataset.id)
    wx.showToast({ title: result.ok ? '已恢复' : result.message, icon: 'none' })
    this.openTrash()
    this.onShow()
  },
  deleteTrash(e) {
    wx.showModal({
      title: '彻底删除',
      content: '彻底删除后无法恢复，确认删除吗？',
      success: r => {
        if (r.confirm) {
          store.deleteTrashedBill(e.currentTarget.dataset.id)
          this.openTrash()
          this.onShow()
        }
      }
    })
  },
  exportClipboard() {
    wx.setClipboardData({ data: backupText(), success: () => wx.showToast({ title: '备份已复制' }) })
  },
  exportTxt() {
    const path = `${wx.env.USER_DATA_PATH}/月度账单助手备份_${Date.now()}.txt`
    wx.getFileSystemManager().writeFile({
      filePath: path,
      data: backupText(),
      encoding: 'utf8',
      success: () => wx.shareFileMessage ? wx.shareFileMessage({ filePath: path }) : wx.showModal({ title: '已生成备份', content: path, showCancel: false }),
      fail: () => wx.showModal({ title: '导出失败', content: '请改用复制备份文本。', showCancel: false })
    })
  },
  importClipboard() {
    wx.getClipboardData({ success: res => this.confirmImport(res.data) })
  },
  importTxt() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['txt', 'json'],
      success: res => {
        const file = res.tempFiles && res.tempFiles[0]
        if (!file) return
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf8',
          success: read => this.confirmImport(read.data),
          fail: () => wx.showModal({ title: '读取失败', content: '请确认文件是 UTF-8 文本。', showCancel: false })
        })
      }
    })
  },
  confirmImport(text) {
    let data
    try { data = JSON.parse(String(text || '').trim()) } catch (e) { return wx.showModal({ title: '导入失败', content: '备份 JSON 格式不正确。', showCancel: false }) }
    wx.showModal({
      title: '覆盖导入备份',
      content: '导入会覆盖当前账单、专项、预算和密码配置，确认继续吗？',
      success: r => {
        if (!r.confirm) return
        try {
          const result = store.importAllData(data)
          this.onShow()
          wx.showToast({ title: `已导入${result.bills}笔`, icon: 'none' })
        } catch (e) { wx.showModal({ title: '导入失败', content: e.message, showCancel: false }) }
      }
    })
  }
})
