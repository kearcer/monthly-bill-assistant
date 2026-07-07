const store = require('../../utils/store')

function backupText() { return JSON.stringify(store.exportAllData()) }

Page({
  data: {},
  onShow() { this.setData({ budget: store.getSettings().budget, hasPassword: store.hasPassword() }) },
  saveBudget(e) {
    const budget = Number(e.detail.value)
    if (budget >= 0) { store.saveSettings({ budget }); wx.showToast({ title: '预算已保存' }) }
  },
  password() { wx.navigateTo({ url: '/pages/lock/lock?mode=' + (this.data.hasPassword ? 'change' : 'setup') }) },
  clearData() {
    wx.showModal({
      title: '清空全部账单',
      content: '此操作无法恢复，请先导出备份。',
      success: r => { if (r.confirm) { wx.setStorageSync('mba_bills_v1', []); wx.showToast({ title: '已清空' }) } }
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
