const store = require('../../utils/store')
const { parseImport } = require('../../utils/import')

function commonRules(dateScope) {
  return `【最高优先级：交易时间必须尽可能精确到秒】
1. 必须主动查找每笔交易的完整交易时间，date 优先且尽可能输出 YYYY-MM-DD HH:mm:ss，不能为了省事只输出日期。
2. 图片显示到秒时，必须原样保留时、分、秒；图片显示到分钟但没有秒时，必须补秒为 00，例如 08:45 输出 08:45:00。
3. 只有图片完全没有任何时分信息、确实只能确认年月日时，才允许输出 YYYY-MM-DD；这种记录会交给用户人工确认。绝不能把图片中可见的时间省略掉。

【其他识别规则】
1. 检查全部图片和图片中的每一笔交易，不要只识别第一笔；不要合并不同交易。
2. 先判断交易方向，再决定是否收录：除付款失败、交易关闭、待支付、已取消等未成功交易外，${dateScope}的支出、收入、退款、退货退款、转入、转出、转存、转支、收款、还款、工资、报销入账等实际发生的金额变动都要导入。
3. 尤其注意金额正负号，优先结合注释、交易说明、栏目、颜色以及“支出/收入/退款/收款/转入/转出/转存/转支/付款/支付成功/交易成功/还款/工资/报销”等文字判断 type。支出用 type:"支出"，收入、退款、收款、转入、转存、工资、报销入账等用 type:"收入"；转支、转出、付款、消费等用 type:"支出"。
4. 必须根据后面的交易说明优先判断正负方向：例如“还款/付款/消费/支出/转支/转出”通常应是支出；“工资/退款/收款/转入/转存/入账/报销”通常应是收入。只有当描述信息、注释或栏目都无法可靠判断时，才以金额数字前检测到的 + 或 - 作为最终依据。
5. amount 取最终实际发生金额，统一输出绝对值数字，不带货币符号、单位或逗号；type 才表示正负方向。余额、优惠额、折扣、原价、银行卡余额和账户余额不是实付金额。
6. merchant 填简洁的商户、收款方或交易对象；无法确认时填写“未知商户”。
7. category 只能是：餐饮、交通、购物、居家、娱乐、其他。餐饮含正餐、外卖、饮料和食品；交通含公交、打车、铁路、机票、加油和停车；购物含网购、日用品、数码和服饰；居家含装修、房租、物业、水电、家居和维修；娱乐含电影、游戏、旅游、运动和会员；其余填其他。
8. note 只填写图片中明确可见的用途或商品信息，没有则填写空字符串，不要编造。
9. 多张图片出现交易时间和带正负方向的金额相同的记录时，必须视为同一笔交易并只保留一次；不要比较商户、描述、备注或分类，即使这些文字不同也不能重复输出。
10. 金额最多保留两位小数。交易方向、日期或金额无法可靠判断时跳过该笔，不要向我提问。`
}

function buildGeneralPrompt() {
  return `你是账单图片识别与结构化助手。我会在这段提示词后附上一张或多张支付记录、账单列表或交易详情长图。请从头到尾检查全部图片，提取其中所有月份实际发生的支出和收入，生成可直接导入“月度账单助手”的 JSON。不得因为月份不同而省略任何交易。

【输出要求】
1. 最终回复只能包含一个合法 JSON 对象，不要解释、总结或使用 Markdown 代码块。
2. JSON 顶层只能包含 bills，不要输出 month；bills 必须是数组，可以同时包含多个年份和月份的交易。
3. 每笔账单必须且只能包含 date、merchant、amount、type、category、note，不能缺少或增加字段；type 只能是“支出”或“收入”。
4. 没有符合条件的成功交易时返回：{"bills":[]}。
5. 严格遵循图片中检测到并结合说明校正后的金额方向：支出为负向、收入为正向；amount 写绝对值，type 写方向。

${commonRules('出现在图片中')}
11. 必须保留图片里的真实年份和月份。长图跨越多个月份时全部输出，按图片中的日期填写，不能把不同月份统一改成同一个月。

【严格 JSON 示例】
{
  "bills": [
    {"date":"2026-07-23 08:45:16","merchant":"星巴克","amount":38.00,"type":"支出","category":"餐饮","note":"咖啡"},
    {"date":"2026-06-22","merchant":"退款入账","amount":24.00,"type":"收入","category":"其他","note":"图片只显示日期"}
  ]
}

请识别随提示词发送的全部图片，并只返回符合以上要求的 JSON。`
}

function buildProjectPrompt(project) {
  const categoryRule = project.category ? `只收录“${project.category}”分类，所有 category 必须填写“${project.category}”。` : project.mode === 'all' ? '收录阶段内图片中的全部实际支出和收入，并按用途分类。' : `只收录与“${project.name}”明确相关的支出和收入，并按用途分类。`
  return `你是账单图片识别与结构化助手。我会附上一张或多张账单截图。请提取自定义账单“${project.name}”在 ${project.start} 至 ${project.end}（包含首尾两天）的支出和收入，生成可直接导入小程序的 JSON。

统计规则：${categoryRule}

【输出要求】
1. 最终回复只能包含一个合法 JSON 对象，不要解释、总结或使用 Markdown 代码块。
2. JSON 顶层只能包含 project 和 bills；project 必须固定为 "${project.name}"，bills 必须是数组。
3. 每笔账单必须且只能包含 date、merchant、amount、type、category、note，不能缺少或增加字段；type 只能是“支出”或“收入”。
4. 没有符合条件的成功交易时返回：{"project":"${project.name}","bills":[]}。
5. 严格遵循图片中检测到并结合说明校正后的金额方向：支出为负向、收入为正向；amount 写绝对值，type 写方向。

${commonRules(`发生在 ${project.start} 至 ${project.end}`)}
11. date 必须落在上述阶段内，阶段外或日期不可靠的记录必须跳过。

【严格 JSON 示例】
{
  "project": "${project.name}",
  "bills": [
    {"date":"${project.start} 09:30:18","merchant":"示例商户","amount":128.50,"type":"支出","category":"${project.category || '其他'}","note":""},
    {"date":"${project.start}","merchant":"示例退款","amount":60.00,"type":"收入","category":"${project.category || '其他'}","note":"图片只显示日期"}
  ]
}

请识别随提示词发送的全部图片，并只返回符合以上要求的 JSON。`
}

function duplicateKey(bill) { return `${bill.date}|${bill.type || '支出'}|${Math.round(Number(bill.amount) * 100)}` }
const DAY_PAGE_SIZE = 50

Page({
  data: { text: '', textLength: 0, bills: [], prompt: '', promptVisible: false, dateConfirmVisible: false, dayOnlyBills: [], displayedDayOnlyBills: [], dayConfirmPage: 0, dayConfirmPageText: '1', dayConfirmPages: 1, skippedDuplicates: 0, month: '', project: null, scopeLabel: '' },
  onLoad(query) {
    if (query.projectId) {
      const project = store.getProject(query.projectId)
      if (!project) return wx.showModal({ title: '专项账单不存在', showCancel: false, success: () => wx.navigateBack() })
      this.scope = { projectId: project.id, projectName: project.name, start: project.start, end: project.end, category: project.category }
      return this.setData({ project, scopeLabel: `“${project.name}”（${project.start} 至 ${project.end}）`, prompt: buildProjectPrompt(project) })
    }
    const month = /^\d{4}-\d{2}$/.test(query.month || '') ? query.month : `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
    this.scope = { month, multiMonth: true }
    this.setData({ month, scopeLabel: '账单图片中全部月份', prompt: buildGeneralPrompt() })
  },
  inputText(e) { this.setData({ text: e.detail.value, textLength: (e.detail.value || '').length }) },
  showPrompt() { this.setData({ promptVisible: true }) }, hidePrompt() { this.setData({ promptVisible: false }) }, noop() {},
  copyPrompt() { wx.setClipboardData({ data: this.data.prompt, success: () => this.setData({ promptVisible: false }) }) },
  importTxt() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['txt'],
      success: res => {
        const file = res.tempFiles && res.tempFiles[0]
        if (!file) return
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf8',
          success: read => this.setData({ text: read.data || '', textLength: (read.data || '').length }, () => wx.showToast({ title: 'TXT 已导入', icon: 'none' })),
          fail: () => wx.showModal({ title: '读取失败', content: '请确认文件是 UTF-8 编码的 TXT 文本。', showCancel: false })
        })
      }
    })
  },
  parse() {
    try {
      const parsed = parseImport(this.data.text, this.scope).map(bill => ({ ...bill, amountText: store.amountText(bill) }))
      const existing = store.getBills()
      const keys = new Set(existing.map(duplicateKey))
      const dayKeys = new Set(existing.map(bill => `${bill.date.slice(0, 10)}|${bill.type || '支出'}|${Math.round(Number(bill.amount) * 100)}`))
      const parsedDayCounts = parsed.reduce((counts, bill) => { const key = `${bill.date.slice(0, 10)}|${bill.type || '支出'}|${Math.round(Number(bill.amount) * 100)}`; counts[key] = (counts[key] || 0) + 1; return counts }, {})
      const seen = new Set()
      const seenDays = new Set()
      let skippedDuplicates = 0
      const bills = parsed.filter(bill => {
        const key = duplicateKey(bill)
        const dayKey = `${bill.date.slice(0, 10)}|${bill.type || '支出'}|${Math.round(Number(bill.amount) * 100)}`
        if (bill.needsDateConfirmation) {
          if (dayKeys.has(dayKey) || seenDays.has(dayKey)) { skippedDuplicates++; return false }
          seenDays.add(dayKey)
          bill.potentialDuplicate = parsedDayCounts[dayKey] > 1
          return true
        }
        if (keys.has(key) || seen.has(key)) { skippedDuplicates++; return false }
        seen.add(key); return true
      })
      if (!bills.length) return wx.showModal({ title: skippedDuplicates ? '交易已存在' : '没有可导入账单', content: skippedDuplicates ? `检测到 ${skippedDuplicates} 笔交易时间和金额相同的账单，已跳过且不会导入。` : `AI 没有识别出属于${this.data.scopeLabel}的有效支出。`, showCancel: false })
      const otherMonths = [...new Set(bills.filter(bill => bill.date.slice(0, 7) !== this.data.month).map(bill => bill.date.slice(0, 7)))].sort()
      if (!this.data.project && otherMonths.length) {
        return wx.showModal({ title: '检测到其他月份', content: `除 ${this.data.month} 外，还检测到 ${otherMonths.join('、')} 的账单，是否一并导入？`, confirmText: '全部导入', cancelText: '仅当前月', success: result => this.finishParse(result.confirm ? bills : bills.filter(bill => bill.date.slice(0, 7) === this.data.month), skippedDuplicates) })
      }
      this.finishParse(bills, skippedDuplicates)
    } catch (e) { wx.showModal({ title: '无法导入', content: e.message, showCancel: false }) }
  },
  finishParse(bills, skippedDuplicates) {
    if (!bills.length) return wx.showModal({ title: '没有当前月份账单', content: `图片中没有 ${this.data.month} 的可导入账单。`, showCancel: false })
    const dayOnlyBills = bills.map((bill, sourceIndex) => ({ ...bill, sourceIndex, confirmed: false })).filter(bill => bill.needsDateConfirmation)
    this.setData({ bills, skippedDuplicates, dayOnlyBills, dateConfirmVisible: dayOnlyBills.length > 0, dayConfirmPage: 0 }, () => this.refreshDayPage())
  },
  refreshDayPage() {
    const pages = Math.max(1, Math.ceil(this.data.dayOnlyBills.length / DAY_PAGE_SIZE))
    const page = Math.min(this.data.dayConfirmPage, pages - 1)
    const start = page * DAY_PAGE_SIZE
    this.setData({ dayConfirmPage: page, dayConfirmPageText: String(page + 1), dayConfirmPages: pages, displayedDayOnlyBills: this.data.dayOnlyBills.slice(start, start + DAY_PAGE_SIZE).map((item, index) => ({ ...item, confirmIndex: start + index })) })
  },
  changeDayPage(e) {
    const page = this.data.dayConfirmPage + Number(e.currentTarget.dataset.step)
    if (page < 0 || page >= this.data.dayConfirmPages) return
    this.setData({ dayConfirmPage: page }, () => this.refreshDayPage())
  },
  toggleDay(e) { this.setData({ [`dayOnlyBills[${e.currentTarget.dataset.index}].confirmed`]: e.detail.value.length > 0 }, () => this.refreshDayPage()) },
  setAllDays(e) {
    const confirmed = e.currentTarget.dataset.selected === 'true'
    const start = this.data.dayConfirmPage * DAY_PAGE_SIZE
    const end = start + DAY_PAGE_SIZE
    this.setData({ dayOnlyBills: this.data.dayOnlyBills.map((item, index) => index >= start && index < end ? { ...item, confirmed } : item) }, () => this.refreshDayPage())
  },
  importAllDays() {
    this.setData({ dateConfirmVisible: false, dayOnlyBills: [], displayedDayOnlyBills: [] })
  },
  applyDaySelection(e) {
    const selected = new Set(e.currentTarget.dataset.skip === 'all' ? [] : this.data.dayOnlyBills.filter(v => v.confirmed).map(v => v.sourceIndex))
    const bills = this.data.bills.filter((bill, index) => !bill.needsDateConfirmation || selected.has(index))
    this.setData({ bills, dateConfirmVisible: false, dayOnlyBills: [], displayedDayOnlyBills: [] })
    if (!bills.length) wx.showToast({ title: '没有保留可导入账单', icon: 'none' })
  },
  remove(e) { const bills = this.data.bills.slice(); bills.splice(e.currentTarget.dataset.index, 1); this.setData({ bills }) },
  reset() { this.setData({ bills: [], skippedDuplicates: 0 }) },
  save() {
    if (!this.data.bills.length) return wx.showToast({ title: '没有可导入的账单', icon: 'none' })
    const bills = this.data.bills.map(({ needsDateConfirmation, potentialDuplicate, amountText, ...bill }) => bill)
    store.addBills(bills)
    wx.showToast({ title: `已导入${bills.length}笔` })
    setTimeout(() => this.data.project ? wx.navigateBack() : wx.reLaunch({ url: '/pages/home/home' }), 500)
  }
})
