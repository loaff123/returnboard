import {solve, preset, make} from './engine.mjs'
const $ = id => document.getElementById(id)
const words = {
  topic:['Chess club  /  Double round robin','国际象棋俱乐部  /  双循环赛'],
  title:['Plan the return leg','安排第二循环'],
  example:['Starting scenario','起始案例'],
  club:['Club · Fixed dates','俱乐部 · 锁定赛程'],
  mirror:['Mirror · Gap 9','镜像 · 轮差 9'],
  relaxed:['Original order · Gap 8','原顺序 · 轮差 8'],
  swap:['Swap last two · Gap 8','对调首循环末两轮 · 轮差 8'],
  conflict:['Conflict · Impossible date','冲突 · 无解赛程'],
  players:['Players','人数'],gap:['Min. gap','最小轮差'],
  first:['First leg · Block order','首循环 · 配对组顺序'],
  pins:['Return leg · Pinned blocks','第二循环 · 锁定的配对组'],
  run:['Analyse','分析'], reset:['Reset example','恢复案例'],
  unsolved:['No calendar fits','没有可行赛程'],clear:['Release all pins','解除全部锁定'],
  result:['Best calendar','最优赛程'],triples:['Triples','三连同色'],breaks:['Breaks','相邻同色'],
  ties:['Optimal orders','最优排法数'],order:['Return block order','第二循环配对组顺序'],
  colors:['Colour runs','逐轮执色'],
  colorKey:['W is White, B is Black. Orange marks the end of each same-colour triple. The divider separates the legs.','W 为白，B 为黑。橙线标出每个三连同色的末轮，中间空隙分隔两个循环。'],
  whatif:['What if I pin a block?','锁定配对组会怎样？'],
  tip:['Rows are return slots, columns are blocks. Select a square to test a pin. A dot marks the displayed order. Use arrow keys to move.','行是第二循环的轮次，列是配对组编号。选中格子试算锁定效果，圆点表示当前排法。可用方向键移动。'],
  optimal:['Optimal','最优可选'],trade:['More costly','代价更高'],impossible:['Unavailable','不可选'],fixed:['Pinned','已锁定'],
  draw:['Board pairings','逐台配对'],table:['White first. Highlighted return rows in peach are pinned.','白方在前，浅橙色表示锁定的轮次。'],
  csv:['Pairings CSV','配对 CSV'],download:['Report JSON','报告 JSON'],
  how:['How it works','计算方式'],
  model:['Each block is one Berger round. Rematches exchange colours. With the first leg fixed, minimise three-game same-colour windows, then adjacent same-colour pairs. Four in a row count as two triples and three breaks. Both legs and the join count.','每个配对组是贝格尔表的一轮，重赛时双方换色。固定首循环后，先尽量减少三连同色，再尽量减少相邻同色。连续四次同色计两组三连和三对相邻，跨循环也计入。'],
  limit:['Ties display the smallest block sequence in dictionary order. Even fields only, without byes. These are planning examples. Check the event rules before publishing a draw.','最优方案并列时展示配对组编号按字典序最小的一种。只处理偶数人数、无轮空的赛程。案例用于规划，公布前请核对赛事规则。'],
  local:['Solved on this device · No uploads','在本机计算 · 不上传数据'],
  source:['FIDE Berger tables','FIDE 贝格尔表'],license:['Licence','许可']
}
let zh=false, report, picked, dirty=false, error
const t=(en,cn)=>zh?cn:en
const tr=k=>t(...words[k])
const seq=n=>Array.from({length:n},(_,i)=>i+1)
const num=x=>x.toLocaleString(zh?'zh-CN':'en-US')
const th=a=>a.map(v=>'<th scope="col">'+v+'</th>').join('')
const row=(id,content,cls='')=>'<tr class="'+cls+'"><th scope="row">'+id+'</th>'+content+'</tr>'
const blockLabel=(s,b)=>t('Slot '+s+' · Block '+b,'第 '+s+' 轮 · 配对组 '+b)
const score=v=>t(v.triples+' triples · '+v.breaks+' breaks','三连 '+v.triples+' · 相邻同色 '+v.breaks)
const same=v=>v.triples===report.best.triples && v.breaks===report.best.breaks
const detail=v=>v ? score(v)+t(' · '+num(v.count)+' optimal with this pin',' · 此锁定下有 '+num(v.count)+' 种最优排法') : t('No calendar fits this additional pin.','追加此锁定后无可行赛程。')
const steps=()=>seq(report.order.length)
$('n').innerHTML=seq(7).map(j=>'<option>'+(j*2+2)+'</option>').join('')
function inspect(slot,block,focus){
  picked=[slot,block]
  const v=report.cells[slot-1][block-1]
  const locked=report.input.pins[slot-1]===block
  const buttons=$('matrix').querySelectorAll('button')
  for(const btn of buttons){
    const selected=+btn.dataset.slot===slot && +btn.dataset.block===block
    btn.classList.toggle('picked',selected)
    btn.tabIndex=selected?0:-1
    btn.setAttribute('aria-pressed',String(selected))
    if(selected && focus) btn.focus()
  }
  const distance=report.order.length+slot-1-report.input.first.indexOf(block)
  $('pick').textContent=blockLabel(slot,block)+t(' · Gap ',' · 轮差 ')+distance
  const first=report.input.first.indexOf(block)
  const games=report.rounds[first].map(([w,b])=>b+'–'+w).join('  /  ')
  $('match').textContent=t('Round '+(report.order.length+slot)+' · White first · ','第 '+(report.order.length+slot)+' 轮 · 白方在前 · ')+games
  let desc=detail(v)
  if(v && !locked && !same(v)) {
    const delta=v.triples-report.best.triples
    desc+=delta?t(' · +'+delta+' triples',' · 三连增加 '+delta):t(' · +'+(v.breaks-report.best.breaks)+' breaks',' · 相邻同色增加 '+(v.breaks-report.best.breaks))
  }
  $('effect').textContent=desc
  $('toggle').textContent=locked?t('Unpin','解锁'):t('Pin here','锁定')
  $('toggle').disabled=!v
}
function matrix(){
  const {input,cells,order}=report
  $('matrix').setAttribute('aria-label',tr('whatif'))
  $('matrix').innerHTML='<thead><tr>'+th(['↓ →',...steps()])+'</tr></thead><tbody>'+
    steps().map(s=>row(s,steps().map(b=>{
      const v=cells[s-1][b-1], locked=input.pins[s-1]===b
      const cls=locked?'locked':!v?'':same(v)?'best':'trade'
      const desc=blockLabel(s,b)+' · '+tr(locked?'fixed':!v?'impossible':same(v)?'optimal':'trade')+' · '+detail(v)
      return '<td><button type="button" title="'+desc+'" aria-label="'+desc+'" class="'+cls+'" data-slot="'+s+'" data-block="'+b+'">'+(order[s-1]===b?'●':v?'':'×')+'</button></td>'
    }).join(''))).join('')+'</tbody>'
  fit()
  if(!picked) {
    const j=input.pins.findIndex(b=>!b)
    picked=[Math.max(0,j)+1,order[Math.max(0,j)]]
  }
  inspect(...picked,false)
}
function fit(){
  if(!report?.ok) return
  const r=report.order.length
  $('matrix').style.setProperty('--unit',Math.min(46,Math.max(27,Math.floor(($('plot').clientWidth-38)/r)-3))+'px')
}
function tables(){
  const {colors,rounds,order,input}=report
  const {n,pins,first}=input
  const r=n-1
  $('colors').setAttribute('aria-label',tr('colors'))
  $('colors').innerHTML='<thead><tr>'+th(['#',...seq(2*r)])+'</tr></thead><tbody>'+
    colors.map((line,i)=>row(i+1,[...line].map((ch,j)=>{
      const triple=j>=2 && ch===line[j-1] && ch===line[j-2]
      return '<td class="'+(j===r?'split ':'')+(ch==='B'?'dark ':'')+(triple?'triple':'')+'">'+ch+'</td>'
    }).join(''))).join('')+'</tbody>'
  $('sheet').setAttribute('aria-label',tr('draw'))
  $('board').innerHTML='<thead><tr>'+th([t('Round','轮次'),t('Block','配对组'),...seq(n/2).map(k=>t('Board ','台次 ')+k)])+'</tr></thead><tbody>'+
    rounds.map((games,j)=>row(j+1,'<td>'+[...first,...order][j]+'</td>'+games.map(([w,b])=>'<td>'+w+' – '+b+'</td>').join(''),j<r?'':pins[j-r]?'pinned':'return')).join('')+'</tbody>'
}
function render(){
  document.documentElement.lang=zh?'zh-Hans':'en'
  document.title='ReturnBoard · '+tr('title')
  $('lang').lang=zh?'en':'zh-Hans'
  $('lang').textContent=t('简体中文','English')
  document.querySelectorAll('[data-i]').forEach(el=>el.textContent=tr(el.dataset.i))
  const r=+$('n').value-1
  $('gap').max=r
  $('guide').textContent=t('Order blocks 1–'+r+' once each. Enter one pin per return slot, using 0 for free. Separate with spaces or commas. Gap is the difference in round numbers. 1 allows immediate rematches.','首循环将 1–'+r+' 各排一次。第二循环逐轮填写配对组编号，0 表示未锁定。用空格或逗号分隔。轮差为两次交手的轮次编号之差，1 允许连续两轮交手。')
  $('status').hidden=!dirty
  $('status').textContent=dirty?t('Changes pending. Analyse to update.','有未应用的更改，请点击分析。'):''
  $('error').hidden=!error
  $('error').textContent=error?t(error.message,error.zh||error.message):''
  $('results').hidden=!report?.ok
  $('conflict').hidden=!report||report.ok
  if(!report)return
  if(!report.ok){
    $('reason').textContent=t(report.reason,report.reasonZh)
    return
  }
  const {best,mirror,order,input}=report
  $('badge').textContent=input.pins.filter(Boolean).length+t(' pinned · ',' 轮锁定 · ')+num(report.feasible)+t(' feasible',' 种可行排法')
  for(const key of ['triples','breaks','count']) $(key).textContent=num(best[key])
  $('order').textContent=order.join(' ')
  $('baseline').textContent=t('Repeat first order · ','照搬首循环顺序 · ')+score(mirror)+(mirror.ok?'':t(' · Violates pins',' · 不满足锁定条件'))
  tables()
  matrix()
}
function apply(input,keep=false){
  if(!keep) picked=null
  dirty=false
  report=null
  error=null
  $('n').value=input.n
  $('gap').value=input.gap
  $('first').value=input.first.join(' ')
  $('pins').value=input.pins.join(' ')
  try{report=solve(input)}catch(e){error=e}
  render()
}
function parse(id){
  const line=$(id).value.trim()
  const parts=line.includes(',')?line.split(',').map(x=>x.trim()):line.split(/\s+/)
  if(parts.some(p=>!/^\d+$/.test(p)))throw Object.assign(Error('Use whole numbers separated by commas or spaces.'),{zh:'请填写非负整数，用英文逗号或空格分隔。'})
  return parts.map(Number)
}
function reset(){apply(preset($('demo').value))}
$('reset').onclick=$('demo').onchange=reset
$('n').onchange=()=>apply(make(+$('n').value))
for(const id of ['gap','first','pins']) $(id).oninput=()=>{
  dirty=true
  report=error=null
  render()
}
$('editor').onsubmit=e=>{
  e.preventDefault()
  try{
    const input={n:+$('n').value,first:parse('first'),pins:parse('pins'),gap:+$('gap').value}
    report=solve(input)
    picked=error=null
  }catch(e){report=null;error=e}
  dirty=false
  render()
}
$('lang').onclick=()=>{zh=!zh;render()}
$('clear').onclick=()=>apply({...report.input,pins:report.input.pins.map(()=>0)})
$('matrix').onclick=e=>{
  const btn=e.target.closest('button')
  if(btn)inspect(+btn.dataset.slot,+btn.dataset.block,true)
}
$('matrix').onkeydown=e=>{
  let [s,b]=picked
  const r=report.order.length
  const next={ArrowRight:[s,b+1],ArrowLeft:[s,b-1],ArrowDown:[s+1,b],ArrowUp:[s-1,b],Home:[s,1],End:[s,r]}[e.key]
  if(!Array.isArray(next))return
  e.preventDefault()
  if(next.every(x=>x>0&&x<=r))inspect(...next,true)
}
$('toggle').onclick=()=>{
  const [s,b]=picked
  const pins=[...report.input.pins]
  pins[s-1]=pins[s-1]===b?0:b
  apply({...report.input,pins},true)
}
function save(ext,data,type){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([data],{type}))
  link.download='returnboard.'+ext
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),8000)
}
$('download').onclick=()=>save('json',JSON.stringify(report,null,2)+'\n','application/json')
$('csv').onclick=()=>{
  const ids=[...report.input.first,...report.order]
  const rows=report.rounds.flatMap((games,i)=>games.map(([w,b],j)=>[i+1,ids[i],j+1,w,b].join(',')))
  save('csv',['round,block,board,white,black',...rows,''].join('\r\n'),'text/csv')
}
new ResizeObserver(fit).observe($('plot'))
reset()
