const store = require('./utils/store')
const cloudConfig = require('./utils/cloud-config')

App({
  onLaunch() {
    store.ensureSeedData()
    if (cloudConfig.envId && wx.cloud) wx.cloud.init({ env: cloudConfig.envId, traceUser: true })
  },
  onShow(options) {
    if ((!store.hasPassword() || !this.globalData.unlocked) && options.path !== 'pages/lock/lock') {
      wx.reLaunch({ url: `/pages/lock/lock${store.hasPassword() ? '' : '?mode=setup'}` })
    }
  },
  globalData: { unlocked: false }
})
