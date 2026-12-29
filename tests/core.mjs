import {berger,make,solve,preset} from '../engine.mjs'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {writeFileSync,mkdtempSync} from 'node:fs'
const id=a=>a.map(([w,b])=>w+'-'+b)
for(let n=4;n<=16;n+=2) {
  const blocks=berger(n)
  const seen=new Set()
  for(const round of blocks) {
    assert.equal(round.length,n/2)
    assert.deepEqual(round.flat().sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i+1))
    for(const [w,b] of round) seen.add(Math.min(w,b)*100+Math.max(w,b))
  }
  assert.equal(seen.size,n*(n-1)/2)
  assert.equal(new Set(blocks.flatMap(id)).size,seen.size)
}
const club=preset('club'),demo=solve(club)
assert.deepEqual(demo.best,{triples:0,breaks:26,count:7})
assert.deepEqual(demo.order,[3,2,5,4,7,6,1,9,8])
assert.equal(demo.mirror.ok,false)
assert.equal(solve(preset('mirror')).best.triples,2)
assert.equal(solve(preset('swap')).best.triples,0)
assert.ok(!solve(preset('conflict')).ok)
const crowded=make(6,false,5)
crowded.pins[4]=1
assert.match(solve(crowded).reason,/free slots/)
for(const data of [club,make(6),make(8,true,4)]) {
  const a=solve(data)
  const shifted={...data,first:data.first.slice(),pins:data.pins.slice()}
  for(const [i,row] of a.cells.entries()) for(const [j,cell] of row.entries()) {
    if((data.pins[i]&&data.pins[i]!==j+1)||(data.pins.includes(j+1)&&data.pins[i]!==j+1)){
      assert.equal(cell,null)
      continue
    }
    shifted.pins[i]=j+1
    assert.deepEqual(solve(shifted).best,cell)
    shifted.pins[i]=data.pins[i]
  }
  assert.deepEqual(a.input,data)
}
const bad=[null,[],{},...['8',2,5,17,18,Infinity,NaN].map(n=>({...club,n})),
  ...[0,1.5,10,'2',null].map(gap=>({...club,gap})),
  ...[[],null,[1,1,3,4,5,6,7,8,9],[0,2,3,4,5,6,7,8,9]].map(first=>({...club,first})),
  ...[{},'123',[-1,2,3,4,5,6,7,8,9],[1,1,0,0,0,0,0,0,0],Array(9).fill(-0)].map(pins=>({...club,pins})),{...club,extra:0}]
for(const x of bad) assert.throws(()=>solve(x),e=>!!e.zh)
const file=mkdtempSync('dist/replay-')+'/report.json'
function verify(report){
  writeFileSync(file,JSON.stringify(report))
  return spawnSync(process.execPath,['cli.mjs','--verify',file]).status
}
assert.equal(verify(demo),0)
const attacks=[r=>r.rounds[4][1].reverse(),r=>r.order.reverse(),r=>r.colors.pop(),
  r=>r.best.count++,r=>r.best.breaks--,r=>r.best.triples++,r=>r.input.pins.fill(0),
  r=>r.ok=false,r=>r.cells[0][2].count++,r=>r.cells[0].reverse(),r=>r.mirror.ok=true]
for(const attack of attacks) {
  const r=structuredClone(demo)
  attack(r)
  assert.equal(verify(r),1)
}
console.log('7 fields, presets, all extra pin reruns and both conflict types passed.',bad.length,'invalid inputs and',attacks.length,'corruptions rejected.')
const relaxed=solve(preset('relaxed'))
assert.deepEqual(relaxed.best,{triples:0,breaks:20,count:1})
assert.deepEqual(relaxed.order,[2,3,4,5,6,7,8,9,1])
assert.equal(solve(preset('swap')).best.breaks,24)
assert.equal(demo.feasible,9600)
assert.deepEqual(demo.cells[0][4],{triples:0,breaks:26,count:4})
assert.deepEqual(demo.cells[0][2],{triples:0,breaks:26,count:3})
assert.equal(demo.cells[0][3].breaks,30)
