// File: src/ui/SmokePage.tsx
import { useState } from 'react'
import { Schema } from 'firebase/ai'
import { appCheckStatus, callFeature, wakeDeviceModel } from '../ai/hybrid'
import { installLocalPack, listen, localSpeechStatus } from '../speech/recognizer'
import type { Mode } from '../domain/types'

interface Row {
  mode: string
  source?: string
  ms: number
  text: string
}

const SCHEMA = Schema.object({ properties: { ok: Schema.boolean() } })

export default function SmokePage() {
  const [rows, setRows] = useState<Row[]>([])
  const [appCheck, setAppCheck] = useState('not checked')
  const [speech, setSpeech] = useState('not checked')
  const [wake, setWake] = useState('not woken')
  const [heard, setHeard] = useState('')
  const run = async (mode: Mode) => {
    const t = performance.now()
    try {
      const r = await callFeature({ feature: 'marking', mode, schema: SCHEMA, system: 'Reply with JSON {"ok": true}.', prompt: 'ready?', diagnostic: true })
      setRows(x => [...x, { mode, source: r.source, ms: r.ms, text: r.text }])
    } catch (e) {
      setRows(x => [...x, { mode, ms: Math.round(performance.now() - t), text: `ERROR: ${String(e)}` }])
    }
  }
  return (
    <section className="page">
      <h1>Diagnostics: hybrid smoke test</h1>
      <button onClick={() => void run('prefer_on_device')}>Prefer on-device</button>{' '}
      <button onClick={() => void run('only_on_device')}>Only on-device</button>{' '}
      <button onClick={() => void run('only_in_cloud')}>Only cloud</button>{' '}
      <button onClick={() => void wakeDeviceModel(f => setWake(`downloading ${Math.round(f * 100)}%`)).then(() => setWake('awake')).catch(e => setWake(String(e)))}>Wake the examiner</button>{' '}
      <button onClick={() => void appCheckStatus().then(setAppCheck)}>App Check status</button>
      <p>On-device model: {wake}</p>
      <p>App Check: {appCheck}</p>
      <h2>Mic test (speech recognition, on this laptop only)</h2>
      <button onClick={() => void localSpeechStatus('en-NG').then(s => setSpeech(`en-NG: ${s}`))}>Check en-NG pack</button>{' '}
      <button onClick={() => void installLocalPack('en-NG').then(ok => setSpeech(ok ? 'en-NG pack installed' : 'install failed or unsupported'))}>Install en-NG pack</button>{' '}
      <button onClick={() => { const l = listen({ lang: 'en-NG', onText: t => setHeard(t), onEnd: () => undefined, onError: m => setSpeech(m) }); if (!l) setSpeech('local recognition cannot be guaranteed: typing only'); else window.setTimeout(() => l.stop(), 15000) }}>Listen for 15 seconds</button>
      <p>{speech}</p>
      <p>Heard: {heard}</p>
      <h2>Hybrid calls</h2>
      <pre>{rows.map(r => `${r.mode} -> ${r.source ?? '?'} ${r.ms} ms: ${r.text}`).join('\n')}</pre>
    </section>
  )
}
