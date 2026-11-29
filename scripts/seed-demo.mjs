// File: scripts/seed-demo.mjs
import { readFileSync } from 'node:fs'

const root = new URL('..', import.meta.url).pathname
const dataset = JSON.parse(readFileSync(`${root}src/calibration/dataset.json`, 'utf8'))
const answers = dataset.answers ?? []
const points = Object.keys(dataset.points ?? {})
const labels = answers.map(a => a[0])
const required = ['bluff', 'wrong', 'paraphrase', 'full']
const problems = []
if (answers.length !== 11) problems.push(`expected 11 answers, found ${answers.length}`)
if (points.length !== 6) problems.push(`expected 6 points, found ${points.length}`)
required.forEach(l => { if (!labels.includes(l)) problems.push(`judge tray needs the "${l}" answer`) })
console.log(`Calibration dataset: ${answers.length} answers x ${points.length} points = ${answers.length * points.length} checks`)
console.log('Demo preconditions (manual, checked at demo_rehearsal):')
console.log('- Chrome 158 or newer on the demo Mac; chrome://on-device-internals shows the model; LanguageModel.availability() is "available"')
console.log('- local speech pack for en-NG installed; microphone permission granted for hotseat-viva.web.app')
console.log('- App Check status on #/smoke reads ok on the hosted URL, from a clean Chrome profile')
console.log('- Wi-Fi menu reachable on camera; saved calibration run present in src/calibration/saved-run.json')
if (problems.length > 0) {
  problems.forEach(p => console.error(`FAIL ${p}`))
  process.exit(1)
}
console.log('seed-demo: OK')
