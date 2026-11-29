// File: scripts/verify-claims.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const FEATURES = ['forge', 'marking', 'appeal', 'report']

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      if (name !== 'node_modules' && name !== 'dist' && name !== '.git') walk(p, out)
    } else out.push(p)
  }
  return out
}

function loadSrc() {
  const files = {}
  for (const p of walk(join(root, 'src'))) files[relative(root, p)] = readFileSync(p, 'utf8')
  return files
}

const inDir = (files, dir) => Object.entries(files).filter(([k]) => k.startsWith(dir))

export function checks(files, strict = true) {
  const results = []
  const add = (name, ok, detail, needs = []) => {
    const missing = needs.filter(f => !(f in files))
    if (!strict && missing.length > 0) results.push({ name, ok: null, detail: `SKIP: not built yet (${missing.join(', ')})` })
    else results.push({ name, ok, detail })
  }
  const hybrid = files['src/ai/hybrid.ts'] ?? ''
  add('sponsor-adapter: hybrid.ts imports firebase/ai and calls getGenerativeModel', /from 'firebase\/ai'/.test(hybrid) && /getGenerativeModel\(/.test(hybrid), 'src/ai/hybrid.ts', ['src/ai/hybrid.ts'])
  add('sponsor-adapter: inferenceSource is read', /inferenceSource/.test(hybrid), 'src/ai/hybrid.ts', ['src/ai/hybrid.ts'])
  for (const f of FEATURES) {
    const hit = inDir(files, 'src/ai/').some(([k, v]) => !k.endsWith('hybrid.ts') && new RegExp(`feature: '${f}'`).test(v))
    add(`feature-routing: ${f} calls Firebase AI Logic through callFeature()`, hit, 'src/ai/*.ts', ['src/ai/hybrid.ts'])
  }
  const leaks = Object.entries(files).filter(([k, v]) => !k.startsWith('src/ai/') && k !== 'src/firebase.ts' && /from ['"](\.\.?\/)+firebase['"]/.test(v)).map(([k]) => k)
  add('dependency-flow: only src/ai imports src/firebase', leaks.length === 0, leaks.join(', '), ['src/ai/hybrid.ts'])
  const bad = inDir(files, 'src/domain/').filter(([k, v]) => !k.endsWith('.test.ts') && /from '(\.\.\/(ai|store|ui|speech|calibration)|firebase)/.test(v)).map(([k]) => k)
  add('dependency-flow: src/domain imports nothing outward', bad.length === 0, bad.join(', '))
  const seedImport = inDir(files, 'src/domain/').filter(([k, v]) => !k.endsWith('.test.ts') && /\.\.\/seed/.test(v)).map(([k]) => k)
  add('dependency-flow: domain does not import seed', seedImport.length === 0, seedImport.join(', '))
  const keys = Object.entries(files).filter(([, v]) => /AIza[0-9A-Za-z_-]{20,}/.test(v)).map(([k]) => k)
  add('no-secrets: no API key pattern in src', keys.length === 0, keys.join(', '))
  const store = files['src/store/session-store.ts'] ?? ''
  add('privacy: appeals lock under the privacy switch', /state: 'locked'/.test(store) && /settings\.privacy/.test(store), 'src/store/session-store.ts', ['src/store/session-store.ts'])
  const marker = files['src/ai/marker.ts'] ?? ''
  add('privacy: marker refuses to call when Nano is not ready under privacy', /DeviceUnavailableError/.test(marker), 'src/ai/marker.ts', ['src/ai/marker.ts'])
  return results
}

const summarise = (rows) => {
  const n = (p) => rows.filter(p).length
  const pipeline = (r) => r.outcome === 'full'
  return {
    checks: rows.length,
    codeUnearned: n(r => r.codeYes && !r.truth),
    codeMissed: n(r => !r.codeYes && r.truth),
    nanoUnearned: n(r => r.nanoYes && !r.truth),
    nanoMissed: n(r => !r.nanoYes && r.truth),
    pipelineUnearned: n(r => pipeline(r) && !r.truth),
    pipelineMissed: n(r => !pipeline(r) && r.truth),
    disagreements: n(r => r.codeYes !== r.nanoVerified),
    truePoints: n(r => r.truth),
    agreedUnearned: n(r => r.codeYes && r.nanoVerified && !r.truth),
  }
}

/** Claim C-1: every stored summary must equal the summary recomputed from its own rows. */
export function recomputeCalibration() {
  const file = join(root, 'src', 'calibration', 'saved-run.json')
  if (!existsSync(file)) return { state: 'NOT_CLAIMED', lines: ['NO SAVED RUN YET (src/calibration/saved-run.json absent)'] }
  const run = JSON.parse(readFileSync(file, 'utf8')).run
  if (!run) return { state: 'NOT_CLAIMED', lines: ['NO SAVED RUN YET (saved-run.json has run: null)'] }
  const lines = []
  let ok = true
  run.rows.forEach((rows, i) => {
    const got = summarise(rows)
    const stored = run.summaries[i]
    const same =
      stored.checks === got.checks && stored.code.unearned === got.codeUnearned && stored.code.missed === got.codeMissed &&
      stored.nano.unearned === got.nanoUnearned && stored.nano.missed === got.nanoMissed &&
      stored.pipeline.unearned === got.pipelineUnearned && stored.pipeline.missed === got.pipelineMissed &&
      stored.disagreements === got.disagreements && stored.truePoints === got.truePoints && stored.agreedUnearned === got.agreedUnearned
    if (!same) ok = false
    lines.push(`${same ? 'PASS' : 'FAIL'} C-1 run ${i + 1}: ${JSON.stringify(got)}`)
  })
  return { state: ok ? 'VERIFIED' : 'FAILED', lines }
}

function deleteSmoke(files) {
  let failures = 0
  const expectFail = (label, mutated) => {
    const broke = checks(mutated, true).some(r => r.ok === false)
    console.log(`${broke ? 'PASS' : 'FAIL'} delete-smoke: ${label} breaks a check`)
    if (!broke) failures += 1
  }
  expectFail('remove getGenerativeModel from hybrid.ts', { ...files, 'src/ai/hybrid.ts': (files['src/ai/hybrid.ts'] ?? '').replaceAll('getGenerativeModel(', 'removed(') })
  expectFail('stop reading inferenceSource', { ...files, 'src/ai/hybrid.ts': (files['src/ai/hybrid.ts'] ?? '').replaceAll('inferenceSource', 'removed') })
  for (const f of FEATURES) {
    const mutated = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, k.startsWith('src/ai/') ? v.replaceAll(`feature: '${f}'`, "feature: 'removed'") : v]))
    expectFail(`remove the ${f} call`, mutated)
  }
  return failures
}

const files = loadSrc()
if (process.argv.includes('--delete-smoke')) {
  process.exit(deleteSmoke(files) === 0 ? 0 : 1)
}
const strict = process.argv.includes('--strict')
const results = checks(files, strict)
results.forEach(r => console.log(r.ok === null ? `SKIP ${r.name} (${r.detail})` : `${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.ok ? '' : ` (${r.detail})`}`))
const calibration = recomputeCalibration()
calibration.lines.forEach(l => console.log(l))
mkdirSync(join(root, 'evidence'), { recursive: true })
writeFileSync(join(root, 'evidence', 'claims.json'), JSON.stringify({ at: new Date().toISOString(), results, calibration }, null, 2))
process.exit(results.every(r => r.ok !== false) && calibration.state !== 'FAILED' ? 0 : 1)
