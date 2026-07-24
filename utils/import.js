const CATEGORIES = ['餐饮', '交通', '购物', '居家', '娱乐', '其他']

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}(?: (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)?$/.test(value)) return false
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return !Number.isNaN(date.getTime()) && date.getFullYear() === Number(value.slice(0, 4)) && date.getMonth() + 1 === Number(value.slice(5, 7)) && date.getDate() === Number(value.slice(8, 10))
}

function parseImport(text, scope = {}) {
  const clean = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let data
  try { data = JSON.parse(clean) } catch (e) { throw new Error('JSON 格式不正确，请完整复制 AI 返回的内容') }
  if (!data || !Array.isArray(data.bills)) throw new Error('需要包含有效的 bills 数组')
  if (scope.projectName) {
    if (data.project !== scope.projectName) throw new Error(`project 必须是“${scope.projectName}”`)
  } else if (scope.multiMonth) {
    // 长图导入允许 bills 跨越任意月份，顶层无需 month。
  } else if (!/^\d{4}-\d{2}$/.test(data.month || '')) throw new Error('需要包含有效的 month')
  else if (scope.month && data.month !== scope.month) throw new Error(`month 必须是 ${scope.month}`)
  return data.bills.flatMap((bill, index) => {
    const number = index + 1
    if (!bill || !validDate(bill.date)) throw new Error(`第 ${number} 笔日期格式不正确`)
    if (scope.projectName && (bill.date.slice(0, 10) < scope.start || bill.date.slice(0, 10) > scope.end)) throw new Error(`第 ${number} 笔日期不在专项账单阶段内`)
    if (!scope.projectName && !scope.multiMonth && bill.date.slice(0, 7) !== data.month) throw new Error(`第 ${number} 笔日期不属于 ${data.month}`)
    if (typeof bill.merchant !== 'string' || !bill.merchant.trim()) throw new Error(`第 ${number} 笔缺少商户名称`)
    if (bill.type !== '支出' && bill.type !== '收入') throw new Error(`第 ${number} 笔 type 必须是支出或收入`)
    const amount = Math.abs(Number(bill.amount))
    if (!Number.isFinite(amount) || amount < 0) throw new Error(`第 ${number} 笔金额必须是有效数字`)
    if (amount === 0) return []
    if (!CATEGORIES.includes(bill.category)) throw new Error(`第 ${number} 笔分类不在允许范围内`)
    if (scope.category && bill.category !== scope.category) throw new Error(`第 ${number} 笔分类必须是${scope.category}`)
    const result = { date: bill.date, merchant: bill.merchant.trim().slice(0, 40), amount: Math.round(amount * 100) / 100, type: bill.type, category: bill.category, note: String(bill.note || '').trim().slice(0, 100), needsDateConfirmation: bill.date.length === 10 }
    if (scope.projectId) result.projectId = scope.projectId
    return [result]
  })
}

module.exports = { parseImport }
