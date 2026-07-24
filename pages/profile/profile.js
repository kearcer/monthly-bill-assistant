const store = require('../../utils/store')
const { mergeCloudConfig, validateCloudConfig, canUseCloudNotice, cloudNoticeLabel } = require('../../utils/cloud-config')

function backupText() { return JSON.stringify(store.exportAllData()) }
function reminderPayload(item, config) {
  return {
    localId: item.id,
    text: item.text,
    repeat: item.repeat,
    date: item.date,
    startTime: item.startTime,
    endTime: item.endTime,
    templateId: config.templateId,
    textKey: config.textKey,
    timeKey: config.timeKey,
    longTerm: config.longTermSubscription,
    page: 'pages/home/home'
  }
}

Page({
  data: { trashVisible: false, trash: [], noticeConfigForm: mergeCloudConfig(), noticeConfigReady: false, noticeConfigLabel: cloudNoticeLabel() },
  onShow() {
    const settings = store.getSettings()
    const noticeConfigForm = mergeCloudConfig(settings.cloudNoticeConfig)
    this.setData({ budget: settings.budget, developerMode: !!settings.developerMode, hasPassword: store.hasPassword(), trashCount: store.getTrash().length, noticeConfigForm, noticeConfigReady: canUseCloudNotice(noticeConfigForm), noticeConfigLabel: cloudNoticeLabel(noticeConfigForm) })
  },
  noop() {},
  inputNoticeConfig(e) {
    const key = e.currentTarget.dataset.key
    if (!['envId', 'templateId', 'textKey', 'timeKey'].includes(key)) return
    this.setData({ [`noticeConfigForm.${key}`]: e.detail.value })
  },
  toggleNoticeLongTerm(e) {
    const longTermSubscription = !!e.detail.value
    this.setData({ 'noticeConfigForm.longTermSubscription': longTermSubscription, noticeConfigLabel: cloudNoticeLabel({ ...this.data.noticeConfigForm, longTermSubscription }) })
  },
  async syncNotifiedMessages(config) {
    const messages = store.getMessages().filter(item => item.notify)
    if (!messages.length || !wx.cloud) return { total: messages.length, failed: 0 }
    wx.cloud.init({ env: config.envId, traceUser: true })
    let failed = 0
    for (const item of messages) {
      try {
        await wx.cloud.callFunction({ name: 'reminders', data: { action: 'save', reminder: reminderPayload(item, config) } })
      } catch (e) {
        failed++
      }
    }
    return { total: messages.length, failed }
  },
  async removeNotifiedMessagesFromCloud(config) {
    const messages = store.getMessages().filter(item => item.notify)
    if (!messages.length || !wx.cloud || !canUseCloudNotice(config)) return { total: messages.length, failed: 0 }
    wx.cloud.init({ env: config.envId, traceUser: true })
    let failed = 0
    for (const item of messages) {
      try {
        await wx.cloud.callFunction({ name: 'reminders', data: { action: 'remove', localId: item.id } })
      } catch (e) {
        failed++
      }
    }
    return { total: messages.length, failed }
  },
  async saveNoticeConfig() {
    const validation = validateCloudConfig(this.data.noticeConfigForm)
    if (!validation.ok) return wx.showToast({ title: validation.errors[0], icon: 'none' })
    store.saveSettings({ cloudNoticeConfig: validation.config })
    const app = getApp()
    let syncResult = { total: 0, failed: 0 }
    if (canUseCloudNotice(validation.config) && wx.cloud) {
      wx.showLoading({ title: '保存中' })
      try {
        syncResult = await this.syncNotifiedMessages(validation.config)
      } finally {
        wx.hideLoading()
      }
    }
    if (app && typeof app.refreshCloudConfig === 'function') app.refreshCloudConfig()
    this.onShow()
    const title = !canUseCloudNotice(validation.config) ? '已保存，可继续补全' : syncResult.failed ? '已保存，部分提醒待重试' : '通知配置已保存'
    wx.showToast({ title, icon: 'none' })
  },
  clearNoticeConfig() {
    wx.showModal({
      title: '删除通知配置',
      content: '删除后留言板将无法再开启微信通知，确认继续吗？',
      success: async result => {
        if (!result.confirm) return
        const savedConfig = mergeCloudConfig(store.getSettings().cloudNoticeConfig)
        let removeResult = { total: 0, failed: 0 }
        wx.showLoading({ title: '删除中' })
        try {
          removeResult = await this.removeNotifiedMessagesFromCloud(savedConfig)
        } finally {
          wx.hideLoading()
        }
        store.getMessages().filter(item => item.notify).forEach(item => store.updateMessage(item.id, { notify: false }))
        store.saveSettings({ cloudNoticeConfig: {} })
        const app = getApp()
        if (app && typeof app.refreshCloudConfig === 'function') app.refreshCloudConfig()
        this.onShow()
        wx.showToast({ title: removeResult.failed ? '已删除，部分云提醒待手动检查' : '通知配置已删除', icon: 'none' })
      }
    })
  },
  async testNoticeConfig() {
    const validation = validateCloudConfig(this.data.noticeConfigForm, { requireComplete: true })
    if (!validation.ok) return wx.showModal({ title: '配置不完整', content: validation.errors[0], showCancel: false })
    if (!wx.cloud) return wx.showModal({ title: '当前环境不支持', content: '请在微信开发者工具或微信中测试云开发。', showCancel: false })
    const app = getApp()
    wx.showLoading({ title: '测试中' })
    try {
      wx.cloud.init({ env: validation.config.envId, traceUser: true })
      await wx.cloud.callFunction({ name: 'reminders', data: { action: 'ping' } })
      wx.hideLoading()
      wx.showModal({ title: '测试成功', content: '云开发环境和 reminders 云函数可用，未发送任何通知。', showCancel: false })
    } catch (e) {
      wx.hideLoading()
      wx.showModal({ title: '测试失败', content: String((e && (e.errMsg || e.message)) || e || '请检查环境 ID、云函数部署和数据库配置。').slice(0, 200), showCancel: false })
    } finally {
      if (app && typeof app.refreshCloudConfig === 'function') app.refreshCloudConfig()
    }
  },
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
