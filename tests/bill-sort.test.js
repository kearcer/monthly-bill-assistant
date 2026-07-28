const { sortBills } = require('../utils/bill-sort')

const bills = [
  { merchant: 'B', amount: 20, date: '2026-07-02 10:00:00' },
  { merchant: 'A', amount: 10, date: '2026-07-01 10:00:00' }
]

if (sortBills(bills, 1)[0].merchant !== 'B') throw new Error('时间降序错误')
if (sortBills(bills, 2)[0].merchant !== 'A') throw new Error('时间升序错误')
if (sortBills(bills, 3)[0].merchant !== 'A') throw new Error('名称升序错误')
if (sortBills(bills, 4)[0].merchant !== 'B') throw new Error('名称降序错误')
if (sortBills(bills, 5)[0].amount !== 20) throw new Error('金额降序错误')
if (sortBills(bills, 6)[0].amount !== 10) throw new Error('金额升序错误')
if (bills[0].merchant !== 'B') throw new Error('排序不应修改原数组')

console.log('专项账单排序测试通过')
