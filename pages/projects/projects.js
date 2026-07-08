const store = require('../../utils/store')
function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function money(value){return Number(value||0).toFixed(2)}
Page({
  data:{projects:[],creating:false,modes:['仅关联到本专项的账单','阶段内全部账单'].concat(store.categories.map(v=>`阶段内${v.name}`)),modeIndex:0,form:{name:'',start:today(),end:today(),budget:''}},
  onShow(){this.load()},
  load(){this.setData({projects:store.getProjects().map(item=>{const s=store.projectSummary(item),budget=Number(item.budget),mode=item.mode==='all'?'阶段全部':item.category||'专项关联',unlimited=!budget;return {...item,mode,totalText:money(s.total),remainingText:unlimited?'无限':`¥${money(Math.max(0,budget-s.total))}`,budgetText:unlimited?'无限':`¥${money(budget)}`,progress:budget?Math.min(100,Math.round(s.total/budget*100)):0,count:s.bills.length}})})},
  showCreate(){this.setData({creating:true})},hideCreate(){this.setData({creating:false})},noop(){},
  nameInput(e){this.setData({'form.name':e.detail.value})},startChange(e){this.setData({'form.start':e.detail.value})},endChange(e){this.setData({'form.end':e.detail.value})},budgetInput(e){this.setData({'form.budget':e.detail.value})},modeChange(e){this.setData({modeIndex:Number(e.detail.value)})},
  create(){const f=this.data.form,budget=f.budget===''?0:Number(f.budget),name=f.name.trim().replace(/["\\]/g,'').slice(0,20),mode=this.data.modeIndex===0?'linked':this.data.modeIndex===1?'all':'category',category=mode==='category'?store.categories[this.data.modeIndex-2].name:'';if(!name)return wx.showToast({title:'请填写账单名称',icon:'none'});if(f.start>f.end)return wx.showToast({title:'结束日期不能早于开始日期',icon:'none'});if(!Number.isFinite(budget)||budget<0)return wx.showToast({title:'预算不能为负数',icon:'none'});const item=store.addProject({name,start:f.start,end:f.end,budget,mode,category});this.setData({creating:false});wx.navigateTo({url:`/pages/project/project?id=${item.id}`})},
  open(e){wx.navigateTo({url:`/pages/project/project?id=${e.currentTarget.dataset.id}`})},
  remove(e){wx.showModal({title:'删除自定义账单',content:'只删除该统计视图，已经记录的支出不会丢失。',success:r=>{if(r.confirm){store.removeProject(e.currentTarget.dataset.id);this.load()}}})}
})
