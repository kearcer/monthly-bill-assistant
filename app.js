const store = require('./utils/store')
const { mergeCloudConfig } = require('./utils/cloud-config')

function initCloudFromSettings() {
  const cloudConfig = mergeCloudConfig(store.getSettings().cloudNoticeConfig)
  if (cloudConfig.envId && wx.cloud) wx.cloud.init({ env: cloudConfig.envId, traceUser: true })
  return cloudConfig
}

App({
  onLaunch() {
    store.ensureSeedData()
    this.globalData.cloudConfig = initCloudFromSettings()
  },
  onShow(options) {
    if ((!store.hasPassword() || !this.globalData.unlocked) && options.path !== 'pages/lock/lock') {
      wx.reLaunch({ url: `/pages/lock/lock${store.hasPassword() ? '' : '?mode=setup'}` })
    }
  },
  refreshCloudConfig() {
    this.globalData.cloudConfig = initCloudFromSettings()
    return this.globalData.cloudConfig
  },
  globalData: { unlocked: false, cloudConfig: mergeCloudConfig() }
})
