// A block is one whole round of the standard Berger draw.
// Only the second leg moves. All players have one game per round.
const seq=n=>Array.from({length:n},(_,i)=>i+1)
function requireThat(ok,message,zh) {
  if(!ok) throw Object.assign(new Error(message),{zh})
}
function field(n) {
  requireThat(Number.isInteger(n)&&n>=4&&n<=16&&n%2===0,
    'Choose an even field from 4 to 16.', '请选择 4 到 16 之间的偶数人数。')
}
export function berger(n) {
  field(n)
  const r=n-1
  return seq(r).map(i=>{
    const pivot=((i-1)*n/2)%r
    const row=[i%2?[pivot+1,n]:[n,pivot+1]]
    for(let j=1;j<n/2;j++) row.push([(pivot+j)%r+1,(pivot+r-j)%r+1])
    return row
  })
}
export function make(n,swap=false,gap=1) {
  field(n)
  const first=seq(n-1)
  if(swap) first.splice(n-3,2,n-1,n-2)
  return {n,first,gap,pins:Array(n-1).fill(0)}
}
export function preset(name) {
  if(name==='mirror') return make(10,false,9)
  if(name==='relaxed') return make(10,false,8)
  if(name==='swap') return make(10,true,8)
  if(name==='club') {
    const data=make(10,false,5)
    data.pins[4]=7
    return data
  }
  if(name==='conflict') {
    const data=make(10,false,8)
    data.pins[0]=4
    return data
  }
  throw new Error('Unknown preset')
}

function validate(input) {
  requireThat(input && Object.keys(input).sort().join(',')==='first,gap,n,pins',
    'Expected n, first, gap and pins.', '请提供 n、first、gap 和 pins。')
  const {n,first,gap,pins}=input
  field(n)
  const r=n-1
  requireThat(Number.isInteger(gap)&&gap>=1&&gap<=r,
    'Use an integer distance from 1 to '+r+'.', '间隔须为 1 至 '+r+' 的整数。')
  const valid=(a,min)=>Array.isArray(a)&&a.length===r&&Array.from(a).every(
    x=>Number.isInteger(x)&&x>=min&&x<=r && !Object.is(x,-0))
  requireThat(valid(first,1)&&new Set(first).size===r,
    'List each block from 1 to '+r+' exactly once.', '首循环须包含 1 至 '+r+' 各一次。')
  requireThat(valid(pins,0)&&new Set(pins.filter(Boolean)).size===pins.filter(Boolean).length,
    'Use '+r+' pins. Use 0 for free slots and each block at most once.',
    '请填写 '+r+' 个位置，0 表示自由，同一配对组最多锁定一次。')
  return {n,first:first.slice(),gap,pins:pins.slice()}
}

function constraints({first,gap,pins}) {
  const r=first.length, allowed=[]
  let free=0, feasible=1
  for(let i=0;i<r;i++) {
    const pin=pins[i]
    if(pin) {
      const distance=r+i-first.indexOf(pin)
      if(distance<gap) return {
        reason:'Return slot '+(i+1)+' gives block '+pin+' a distance of '+distance+', below '+gap+'.',
        reasonZh:'次循环位置 '+(i+1)+' 的配对组 '+pin+' 间隔仅 '+distance+'，低于 '+gap+'。'}
      allowed.push(1<<(pin-1))
    } else {
      // Free slots have nested eligibility sets. Every prefix must have
      // at least as many available, unreserved blocks as free slots.
      const eligible=first.slice(0,r+i-gap+1).filter(b=>!pins.includes(b))
      if(eligible.length<++free) return {
        reason:'Through return slot '+(i+1)+', '+free+' free slots share only '+eligible.length+' eligible unpinned blocks. Release a later pin or lower the distance.',
        reasonZh:'到次循环位置 '+(i+1)+'，有 '+free+' 个空位，但仅有 '+eligible.length+' 个合适的未锁定配对组。请解除后续锁定或缩短间隔。'}
      feasible*=eligible.length-free+1
      allowed.push(eligible.reduce((m,b)=>m|(1<<(b-1)),0))
    }
  }
  return {allowed,feasible}
}

// Across at most 30 rounds there are at most 16 * 29 breaks.
const BASE=512, INF=1<<29
const unpack=v=>({triples:Math.floor(v/BASE),breaks:v%BASE})
function pop(x) {
  let k=0
  for(;x;x&=x-1) k++
  return k
}
const bitId=b=>31-Math.clz32(b)
const whites=round=>round.reduce((m,[w])=>m|(1<<(w-1)),0)
function scores(input,blocks) {
  const {n,first}=input,r=n-1,all=(1<<n)-1
  const masks=blocks.map(whites)
  const begin=first.map(id=>masks[id-1]),back=masks.map(w=>all^w)
  function add(a,b,c) {
    const equal=all^(b^c)
    return pop(equal)+(a===undefined?0:BASE*pop(equal&~(a^b)))
  }
  function total(list) {
    let v=0
    for(let i=1;i<list.length;i++) v+=add(list[i-2],list[i-1],list[i])
    return v
  }
  // Index r denotes the tail of the fixed first leg.
  const width=r+1, table=new Int32Array(width*width*r)
  for(let a=0;a<=r;a++) for(let b=0;b<=r;b++) for(let c=0;c<r;c++)
    table[(a*width+b)*r+c]=add(a===r?begin.at(b===r?-2:-1):back[a],
      b===r?begin.at(-1):back[b],back[c])
  return {initial:total(begin),table,mirror:unpack(total(begin.concat(first.map(i=>back[i-1]))))}
}

// Compact indexing. Each nonempty mask owns a k by k table of ordered
// tails ranked among its k selected bits. Singletons use the only entry.
function layout(r) {
  const size=1<<r, start=new Int32Array(size), rank=new Uint8Array(size*r)
  const depth=new Uint8Array(size)
  let length=1
  for(let m=1;m<size;m++) {
    let k=0
    for(let x=m;x;x&=x-1) rank[m*r+bitId(x&-x)]=k++
    depth[m]=k
    start[m]=length
    length+=k*k
  }
  return {length,start,rank,depth}
}
function optimise(r,allowed,{table,initial}) {
  const full=(1<<r)-1
  const {length,start,rank,depth}=layout(r)
  const before=new Int32Array(length).fill(INF),after=new Int32Array(length).fill(INF)
  const ways=new Float64Array(length),tails=new Float64Array(length)
  const price=new Int32Array(r*r).fill(INF),counts=new Float64Array(r*r)
  before[0]=initial
  ways[0]=1
  function next(m,b,c) {
    if(b===r) return start[m]
    return start[m]+rank[m*r+b]*depth[m]+rank[m*r+c]
  }
  function visit(m,a,b,id,forward) {
    if(m===full) {after[id]=0;tails[id]=1;return}
    if(forward && !ways[id]) return
    const slot=depth[m], offset=(a*(r+1)+b)*r
    for(let x=allowed[slot]&~m;x;x&=x-1) {
      const bit=x&-x,c=bitId(bit),j=next(m|bit,b,c),cost=table[offset+c]
      if(!tails[j]) continue
      if(!forward) {
        const v=cost+after[j]
        if(v<after[id]) {after[id]=v;tails[id]=tails[j]}
        else if(v===after[id]) tails[id]+=tails[j]
      } else {
        const v=before[id]+cost
        if(v<before[j]) {before[j]=v;ways[j]=ways[id]}
        else if(v===before[j]) ways[j]+=ways[id]
        const k=slot*r+c,complete=v+after[j]
        if(complete<price[k]) {price[k]=complete;counts[k]=ways[id]*tails[j]}
        else if(complete===price[k]) counts[k]+=ways[id]*tails[j]
      }
    }
  }
  // A prefix may only contain blocks eligible in at least one past
  // slot. It must contain every block ineligible in all future slots.
  const past=[0],future=Array(r+1).fill(0)
  for(let i=0;i<r;i++) past.push(past[i]|allowed[i])
  for(let i=r-1;i>=0;i--) future[i]=future[i+1]|allowed[i]
  function layer(m,forward) {
    const k=depth[m]
    if((m&~past[k])||(m|future[k])!==full) return
    if(!k) return visit(0,r,r,0,forward)
    if(k===1) return visit(m,r,bitId(m),start[m],forward)
    for(let u=m;u;u&=u-1) {
      const a=bitId(u&-u),row=start[m]+k*rank[m*r+a]
      for(let v=m^(1<<a);v;v&=v-1) {
        const b=bitId(v&-v)
        visit(m,a,b,row+rank[m*r+b],forward)
      }
    }
  }
  for(let m=full;m>=0;m--) layer(m,false)
  for(let m=0;m<full;m++) layer(m,true)
  const best={...unpack(initial+after[0]),count:tails[0]}
  const cells=allowed.map((_,i)=>allowed.map((_,j)=>{
    const k=i*r+j
    return counts[k]?{...unpack(price[k]),count:counts[k]}:null
  }))
  let m=0,a=r,b=r,id=0
  const order=[]
  for(const choices of allowed) {
    for(let x=choices&~m;x;x&=x-1) {
      const bit=x&-x,c=bitId(bit),j=next(m|bit,b,c)
      if(after[id]===table[(a*(r+1)+b)*r+c]+after[j]) {
        order.push(c+1)
        m|=bit;a=b;b=c;id=j
        break
      }
    }
  }
  if(order.length!==r) throw new Error('Internal schedule error')
  return {order,best,cells}
}

export function solve(raw) {
  const input=validate(raw)
  const {n,first,pins}=input,blocks=berger(n)
  const cost=scores(input,blocks)
  const mirror={...cost.mirror,ok:pins.every((x,i)=>!x||x===first[i])}
  const {allowed,feasible=0,reason='',reasonZh=''}=constraints(input)
  if(!allowed) return {input,feasible,ok:false,reason,reasonZh,mirror,best:null,
    cells:first.map(()=>first.map(()=>null)),order:[],colors:[],rounds:[]}
  const answer=optimise(n-1,allowed,cost)
  const rounds=first.map(i=>blocks[i-1]).concat(
    answer.order.map(i=>blocks[i-1].map(([a,b])=>[b,a])))
  const colors=seq(n).map(i=>rounds.map(row=>row.some(([w])=>w===i)?'W':'B').join(''))
  return {input,feasible,ok:true,reason,reasonZh,mirror,...answer,colors,rounds}
}
