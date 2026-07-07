const { parseImport } = require('../utils/import')

const bills = parseImport('{"month":"2026-07","bills":[{"date":"2026-07-23","merchant":"星巴克","amount":38,"category":"餐饮","note":""}]}')
if (bills.length !== 1 || bills[0].amount !== 38 || bills[0].merchant !== '星巴克') throw new Error('AI 导入解析失败')
if (!bills[0].needsDateConfirmation) throw new Error('仅到天的账单未标记确认')
const precise = parseImport('{"month":"2026-07","bills":[{"date":"2026-07-23 08:45:16","merchant":"星巴克","amount":38,"category":"餐饮","note":""}]}')
if (precise[0].needsDateConfirmation) throw new Error('秒级账单不应要求确认')
if (parseImport('{"month":"2026-07","bills":[]}').length !== 0) throw new Error('空账单解析失败')
const project = parseImport('{"project":"装修","bills":[{"date":"2026-06-01","merchant":"建材城","amount":800,"category":"居家","note":"瓷砖"}]}', { projectId:'p1', projectName:'装修', start:'2026-05-01', end:'2026-08-31' })
if (project[0].projectId !== 'p1') throw new Error('专项账单关联失败')
try { parseImport('{"month":"2026-06","bills":[]}', { month:'2026-07' }); throw new Error('月份约束失效') } catch (e) { if (e.message === '月份约束失效') throw e }
const multiMonth = parseImport('{"bills":[{"date":"2026-06-01 10:20:30","merchant":"A","amount":1,"category":"其他","note":""},{"date":"2026-07-01 10:20:30","merchant":"B","amount":2,"category":"其他","note":""}]}', { month:'2026-07', multiMonth:true })
if (multiMonth.length !== 2) throw new Error('跨月长图解析失败')
console.log('AI 导入解析测试通过')
