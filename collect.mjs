import {finish} from './lib/client.mjs'
import fs from 'node:fs'
const file=fs.readdirSync('.').find(x=>/^ma5-\d{4}-\d\d-\d\d.json$/.test(x))
const {index,rows,bars}=JSON.parse(fs.readFileSync(file))
const r=finish(index,rows,bars)
const history=JSON.parse(fs.readFileSync('history.json'))
console.log(r.day,r.pool,r.ok,r.needed,r.counts)
if(!history[r.day]||history[r.day].ok<r.ok)history[r.day]=r
fs.writeFileSync('history.json',JSON.stringify(history))
