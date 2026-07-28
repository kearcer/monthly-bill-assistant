const SORT_OPTIONS = ['自定义顺序', '时间（新到旧）', '时间（旧到新）', '名称（升序）', '名称（降序）', '金额（高到低）', '金额（低到高）']

function sortBills(bills, mode) {
  const sorted = bills.slice()
  const compareName = (a, b) => String(a.merchant || '').localeCompare(String(b.merchant || ''), 'zh-CN')
  const compareAmount = (a, b) => Number(a.amount || 0) - Number(b.amount || 0)
  if (mode === 1) sorted.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
  if (mode === 2) sorted.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
  if (mode === 3) sorted.sort(compareName)
  if (mode === 4) sorted.sort((a, b) => compareName(b, a))
  if (mode === 5) sorted.sort((a, b) => compareAmount(b, a))
  if (mode === 6) sorted.sort(compareAmount)
  return sorted
}

module.exports = { SORT_OPTIONS, sortBills }
