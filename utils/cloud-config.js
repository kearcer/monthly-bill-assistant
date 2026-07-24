const DEFAULT_CONFIG = {
  envId: '',
  templateId: '',
  textKey: 'thing1',
  timeKey: 'time2',
  longTermSubscription: false
}

const KEY_PATTERN = /^[a-zA-Z]+\d+$/

function mergeCloudConfig(value = {}) {
  const source = value && typeof value === 'object' ? value : {}
  return {
    envId: String(source.envId == null ? DEFAULT_CONFIG.envId : source.envId).trim(),
    templateId: String(source.templateId == null ? DEFAULT_CONFIG.templateId : source.templateId).trim(),
    textKey: String(source.textKey == null ? DEFAULT_CONFIG.textKey : source.textKey).trim() || DEFAULT_CONFIG.textKey,
    timeKey: String(source.timeKey == null ? DEFAULT_CONFIG.timeKey : source.timeKey).trim() || DEFAULT_CONFIG.timeKey,
    longTermSubscription: !!source.longTermSubscription
  }
}

function validateCloudConfig(value, options = {}) {
  const config = mergeCloudConfig(value)
  const requireComplete = !!options.requireComplete
  const errors = []
  if (requireComplete && !config.envId) errors.push('请填写云开发环境 ID')
  if (requireComplete && !config.templateId) errors.push('请填写订阅消息模板 ID')
  if (config.envId && /\s/.test(config.envId)) errors.push('云开发环境 ID 不能包含空格')
  if (config.templateId && /\s/.test(config.templateId)) errors.push('订阅消息模板 ID 不能包含空格')
  if (!KEY_PATTERN.test(config.textKey)) errors.push('提醒内容字段名格式不正确')
  if (!KEY_PATTERN.test(config.timeKey)) errors.push('提醒时间字段名格式不正确')
  return { ok: errors.length === 0, errors, config }
}

function canUseCloudNotice(value) {
  return validateCloudConfig(value, { requireComplete: true }).ok
}

function cloudNoticeLabel(value) {
  return mergeCloudConfig(value).longTermSubscription ? '支持持续提醒' : '本次授权可通知一次'
}

module.exports = {
  ...DEFAULT_CONFIG,
  DEFAULT_CONFIG,
  mergeCloudConfig,
  validateCloudConfig,
  canUseCloudNotice,
  cloudNoticeLabel
}
