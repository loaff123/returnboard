import {readFileSync,statSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {solve,preset} from './engine.mjs'

function read(path) {
  const info=statSync(path)
  if(!info.isFile() || info.size>262144) throw Error('Expected a regular file under 256 KiB')
  return JSON.parse(readFileSync(path,'utf8'))
}
try {
  const args=process.argv.slice(2)
  if(args.length===1 && args[0]==='--batch') {
    const rows=JSON.parse(readFileSync(0,'utf8'))
    console.log(JSON.stringify(rows.map(solve)))
  } else if(args.length===2 && args[0]==='--verify') {
    const report=read(args[1])
    if(!isDeepStrictEqual(report,solve(report.input))) throw Error('Report differs from replay')
    console.log('Verified complete report.')
  } else if(args.length===0 || (args.length===1 && !args[0].startsWith('--'))) {
    console.log(JSON.stringify(solve(args.length?read(args[0]):preset('club')),null,2))
  } else throw Error('Usage: node cli.mjs [input.json | --verify report.json | --batch]')
} catch(e) {console.error(e.message);process.exitCode=1}
