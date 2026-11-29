// File: scripts/t2-spike.mjs
import { readFileSync } from 'node:fs'

const root = new URL('..', import.meta.url).pathname
const dataset = JSON.parse(readFileSync(`${root}src/calibration/dataset.json`, 'utf8'))
const pointIds = Object.keys(dataset.points)
for (const [label, text, truth] of dataset.answers) {
  for (const pointId of pointIds) {
    console.log(JSON.stringify({ answerLabel: label, pointId, truth: truth.includes(pointId), text }))
  }
}
