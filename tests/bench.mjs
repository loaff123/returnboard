import {solve,make,berger,preset} from '../engine.mjs'
import {cpus} from 'node:os'
import assert from 'node:assert/strict'

// Exact depth-first enumeration. Cache costs of all three-round windows,
// skip impossible branches immediately and score every extra pin in one pass.
function enumerate({n,first,gap,pins}) {
  const r=n-1
  const rows=berger(n).map(games=>Array.from({length:n},(_,i)=>games.some(([w])=>w===i+1)))
  const list=[...first.map(i=>rows[i-1]),...rows.map(row=>row.map(w=>!w))]
  const base=list.length
  const weights=new Int32Array(base**3)
  for(let a=0;a<base;a++) for(let b=0;b<base;b++) for(let c=0;c<base;c++) {
    let v=0
    for(let j=0;j<n;j++) if(list[b][j]===list[c][j]) v+=1+(list[a][j]===list[c][j]?512:0)
    weights[(a*base+b)*base+c]=v
  }
  const allowed=pins.map((p,i)=>first.reduce((mask,x,j)=>
    (r+i-j>=gap&&(p?x===p:!pins.includes(x)))?mask|1<<(x-1):mask,0))
  const unpack=(s,count)=>({triples:s>>9,breaks:s%512,count})
  let best=Infinity,count=0,order,leaves=0
  const path=new Int32Array(r)
  const cellBest=new Int32Array(r*r).fill(1e8)
  const ways=new Float64Array(r*r)
  function dfs(i,m,a,b,s) {
    if(i===r) {
      leaves++
      if(s<best){best=s;order=Array.from(path,x=>x+1);count=0}
      if(s===best) count++
      for(let j=0;j<r;j++) {
        const pos=j*r+path[j]
        if(s<cellBest[pos]) {cellBest[pos]=s;ways[pos]=0}
        if(s===cellBest[pos]) ways[pos]++
      }
      return
    }
    for(let x=allowed[i]&~m;x;x&=x-1) {
      const bit=x&-x,c=31-Math.clz32(bit)
      path[i]=c
      dfs(i+1,m|bit,b,r+c,s+weights[(a*base+b)*base+r+c])
    }
  }
  let root=list[1].filter((v,j)=>list[0][j]===v).length
  for(let i=2;i<r;i++) root+=weights[((i-2)*base+i-1)*base+i]
  dfs(0,0,r-2,r-1,root)
  const cells=pins.map((_,i)=>pins.map((_,j)=>{
    const k=i*r+j
    return ways[k]?unpack(cellBest[k],ways[k]):null
  }))
  return {order,cells,best:unpack(best,count),leaves}
}
console.log(process.version,process.arch,process.platform,cpus()[0].model)
for(const [key,data] of [['club',preset('club')],['open',make(10)],['tight',make(10,false,9)]]) {
  const times={solve:[],enumerate:[]}
  let leaves
  for(let i=0;i<=5;i++) {
    const outputs={}
    for(const f of i%2?[solve,enumerate]:[enumerate,solve]){
      const start=performance.now()
      outputs[f.name]=f(data)
      if(i) times[f.name].push(performance.now()-start)
    }
    for(const prop of ['order','cells','best']) assert.deepEqual(outputs.solve[prop],outputs.enumerate[prop])
    leaves=outputs.enumerate.leaves
  }
  for(const [method,v] of Object.entries(times))
    console.log(key,leaves,method,'ms',v.map(x=>x.toFixed(3)).join(' '),'median',v.slice().sort((a,b)=>a-b)[2].toFixed(3))
}
const start=performance.now()
const big=solve(make(16))
const ms=performance.now()-start
assert.deepEqual(big.best,{triples:0,breaks:28,count:1})
assert.deepEqual(big.order,make(16).first.reverse())
for(const row of big.cells) {
  assert.ok(row.every(cell=>cell.count>0))
  assert.equal(row.reduce((s,c)=>s+(c.triples===0&&c.breaks===28?c.count:0),0),1)
}
const rss=process.resourceUsage().maxRSS
console.log('16 players, all 15! permutations in scope. Cost',big.best,'ms',ms.toFixed(3),'process peak KiB',rss)
assert.ok(ms<5000 && rss<524288)
