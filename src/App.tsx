import { useState } from 'react'
import { hybridModel, InferenceMode } from './firebase'

type Row = { mode: string; source?: string; ms: number; text: string }

// T1 smoke test: one call per mode, shows which path (on_device / in_cloud) actually answered.
export default function App() {
  const [rows, setRows] = useState<Row[]>([])
  const run = async (label: string, mode: Parameters<typeof hybridModel>[0]) => {
    const t = performance.now()
    try {
      const res = await hybridModel(mode).generateContent('Reply with exactly: ready')
      setRows(r => [...r, { mode: label, source: res.response.inferenceSource, ms: Math.round(performance.now() - t), text: res.response.text() }])
    } catch (e) {
      setRows(r => [...r, { mode: label, ms: Math.round(performance.now() - t), text: 'ERROR: ' + String(e) }])
    }
  }
  return (
    <main style={{ fontFamily: 'system-ui', padding: 24 }}>
      <h1>Hot Seat: T1 smoke test</h1>
      <button onClick={() => run('PREFER_ON_DEVICE', InferenceMode.PREFER_ON_DEVICE)}>Prefer on-device</button>{' '}
      <button onClick={() => run('ONLY_ON_DEVICE', InferenceMode.ONLY_ON_DEVICE)}>Only on-device</button>{' '}
      <button onClick={() => run('ONLY_IN_CLOUD', InferenceMode.ONLY_IN_CLOUD)}>Only cloud</button>
      <pre>{rows.map(r => `${r.mode} -> ${r.source ?? '?'} ${r.ms}ms: ${r.text}`).join('\n')}</pre>
    </main>
  )
}
