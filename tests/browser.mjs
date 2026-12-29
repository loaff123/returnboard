import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {solve,preset,make} from '../engine.mjs'

const root=resolve(process.env.STATIC_ROOT||'.')
const files={'index.html':'text/html','style.css':'text/css','app.mjs':'text/javascript',
  'engine.mjs':'text/javascript','LICENSE':'text/plain'}
const dir=resolve(process.env.CAPTURE||'dist/shots')
mkdirSync(dir,{recursive:true})
const disk=f=>readFileSync(resolve(root,f))
let server,url=process.argv[2]
if(!url) {
  server=createServer((req,res)=>{
    const file=req.url.slice('/returnboard/'.length)||'index.html'
    if(!req.url.startsWith('/returnboard/') || !Object.hasOwn(files,file))
      return res.writeHead(404).end()
    res.writeHead(200,{'content-type':files[file]+';charset=utf-8'})
    res.end(disk(file))
  })
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  url='http://127.0.0.1:'+server.address().port+'/returnboard/'
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
console.log('Chromium',browser.version(),process.argv[2]||'local /returnboard/')
try {
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:width===1280?960:850},
    isMobile:width<500,hasTouch:width<500,acceptDownloads:true})
  page.setDefaultTimeout(8000)
  const errors=[],seen=new Set(),checks=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(['warning','error'].includes(m.type())) errors.push(m.text())})
  page.on('requestfailed',r=>{if(!r.url().endsWith('/LICENSE')) errors.push(r.url())})
  page.on('response',r=>{
    if(!r.url().startsWith(url)||!r.ok()) errors.push([r.url(),r.status()])
    const f=r.url().slice(url.length)||'index.html'
    seen.add(f)
    if(f!=='LICENSE') checks.push(r.body().then(b=>b.equals(disk(f))).catch(()=>false))
  })
  const el=s=>page.locator('#'+s)
  const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
  async function download(button){
    const next=page.waitForEvent('download')
    await button.click()
    return await next
  }
  async function save(label,input){
    const d=await download(el('download'))
    const path=dir+'/'+width+'-'+label+'.json'
    await d.saveAs(path)
    const a=solve(input)
    assert.deepEqual(JSON.parse(readFileSync(path)),a)
    assert.equal(await el('order').textContent(),a.order.join(' '))
    const csv=readFileSync(await (await download(el('csv'))).path(),'utf8').trim().split(/\r?\n/)
    assert.equal(csv.shift(),'round,block,board,white,black')
    const ids=input.first.concat(a.order)
    assert.deepEqual(csv,a.rounds.flatMap((round,i)=>round.map(([w,b],j)=>[i+1,ids[i],j+1,w,b].join(','))))
  }
  async function scan(){
    const v=await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).slice(0,4)]))
    assert.deepEqual(v,[])
    await fit()
  }
  await page.goto(url)
  assert.equal(await el('count').textContent(),'7')
  assert.ok((await Promise.all(checks)).every(Boolean))
  await page.reload()
  assert.equal(await el('triples').textContent(),'0')
  assert.equal(await el('breaks').textContent(),'26')
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core')})
  await scan()
  await page.screenshot({path:dir+'/'+width+'-demo.png',fullPage:true})
  await save('demo',preset('club'))
  const cell=(s,b)=>page.locator('#matrix button[data-slot="'+s+'"][data-block="'+b+'"]')
  await cell(1,3).press('ArrowRight')
  assert.equal(await cell(1,4).getAttribute('aria-pressed'),'true')
  assert.match(await el('effect').textContent(),/30 breaks/)
  await cell(1,4).press('End')
  assert.ok(await el('toggle').isDisabled())
  await cell(1,5).click()
  await el('toggle').press('Enter')
  assert.equal(await el('count').textContent(),'4')
  const pinned=preset('club')
  pinned.pins[0]=5
  await save('pinned',pinned)
  await el('toggle').click()
  assert.equal(await el('count').textContent(),'7')
  await el('lang').click()
  await scan()
  await page.screenshot({path:dir+'/'+width+'-zh.png',fullPage:true})
  await el('demo').selectOption('mirror')
  assert.equal(await el('triples').textContent(),'2')
  assert.equal(await page.locator('#colors td.triple').count(),2)
  await el('demo').selectOption('relaxed')
  assert.equal(await el('breaks').textContent(),'20')
  await el('demo').selectOption('swap')
  assert.equal(await el('breaks').textContent(),'24')
  assert.equal(await el('triples').textContent(),'0')
  await el('demo').selectOption('conflict')
  assert.ok(await el('conflict').isVisible())
  await el('clear').click()
  await el('pins').fill('0,1,1,0,0,0,0,0,0')
  assert.ok(await el('results').isHidden())
  await el('run').press('Enter')
  assert.ok(await el('error').isVisible())
  assert.match(await el('error').textContent(),/[\u4e00-\u9fff]/)
  await el('reset').click()
  await el('n').selectOption('8')
  await el('first').fill('1,2,3,4,5,7,6')
  await el('gap').fill('6')
  await el('run').click()
  await save('custom',make(8,true,6))
  await el('n').selectOption('16')
  await fit()
  assert.equal(await el('breaks').textContent(),'28')
  await cell(15,15).click()
  assert.equal(await cell(15,15).getAttribute('aria-pressed'),'true')
  const license=await download(page.locator('a[download]'))
  assert.deepEqual(readFileSync(await license.path()),disk('LICENSE'))
  assert.deepEqual(errors,[])
  assert.ok((await Promise.all(checks)).every(Boolean))
  for(const f of Object.keys(files)) if(f!=='LICENSE') assert.ok(seen.has(f))
  console.log(width,'reload, languages, two axe scans, keyboard, lock, conflict, invalid recovery, 16 players, licence, 3 JSON and 3 CSV, matching resources, clean console')
  await page.close()
 }
} finally {
 await browser.close()
 server?.close()
}
