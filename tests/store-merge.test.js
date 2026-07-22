const storage = {}
global.wx = {
  getStorageSync(key) { return storage[key] || '' },
  setStorageSync(key, value) { storage[key] = value },
  removeStorageSync(key) { delete storage[key] }
}

const store = require('../utils/store')
store.addBills([
  { merchant: '早餐', amount: 10, type: '支出', date: '2026-07-22 08:00:00', category: '餐饮', projectId: 'p1' },
  { merchant: '午餐', amount: 20, type: '支出', date: '2026-07-22 12:00:00', category: '餐饮', projectId: 'p1' }
])
const ids = store.getBills().map(item => item.id)
const result = store.mergeBills(ids, 'p1')
if (!result.ok || result.bill.amount !== 30 || result.bill.type !== '支出') throw new Error('专项账单合并失败')
if (store.getTrash().length !== 2) throw new Error('合并来源账单未进入垃圾桶')
store.addBills([
  { merchant: '支出', amount: 1, type: '支出', date: '2026-07-23 08:00:00', category: '其他', projectId: 'p1' },
  { merchant: '收入', amount: 1, type: '收入', date: '2026-07-23 09:00:00', category: '其他', projectId: 'p1' }
])
if (store.mergeBills(store.getBills().slice(0, 2).map(item => item.id), 'p1').ok) throw new Error('不同收支类型不应合并')
console.log('专项账单合并测试通过')
