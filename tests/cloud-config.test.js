const { mergeCloudConfig, validateCloudConfig, canUseCloudNotice, cloudNoticeLabel } = require('../utils/cloud-config')

const merged = mergeCloudConfig({ envId: ' env-prod ', templateId: ' tmpl123 ', textKey: ' ', longTermSubscription: 1 })
if (merged.envId !== 'env-prod' || merged.templateId !== 'tmpl123') throw new Error('通知配置合并失败')
if (merged.textKey !== 'thing1' || !merged.longTermSubscription) throw new Error('通知配置默认值回退失败')

const invalid = validateCloudConfig({ envId: 'env prod', templateId: 'tmpl123', textKey: 'thing', timeKey: 'time2' }, { requireComplete: true })
if (invalid.ok || invalid.errors.length !== 2) throw new Error('通知配置校验未识别无效字段')

const valid = validateCloudConfig({ envId: 'env-prod', templateId: 'tmpl123', textKey: 'thing1', timeKey: 'time2' }, { requireComplete: true })
if (!valid.ok || !canUseCloudNotice(valid.config)) throw new Error('通知配置有效性判断失败')
if (cloudNoticeLabel({ longTermSubscription: true }) !== '支持持续提醒') throw new Error('通知配置文案错误')

console.log('通知配置测试通过')