// File: src/ui/RoutingBar.tsx
import { POLICY, effectiveMode, summariseRoutes, whyCloud } from '../domain/routing'
import { actions } from '../store/session-store'
import { Chip, SourceChip } from './Chip'
import Nav from './Nav'
import { useDeviceChecked } from './deviceChecked'
import { useApp } from './hooks'
import { kbLabel, modeLabel, nanoLabel, rowNote } from './labels'
import { useAppCheck } from './useAppCheck'

function StatusCluster() {
  const app = useApp()
  const appCheck = useAppCheck()
  const sum = summariseRoutes(app.routes)
  const checked = useDeviceChecked()
  const nano = checked ? app.device.availability : 'checking'
  return (
    <div className="status" role="group" aria-label="Connection, device and privacy">
      <Chip tone={app.online ? 'ok' : 'off'}>{app.online ? 'Online' : 'Offline'}</Chip>
      <Chip tone={nano === 'available' ? 'ok' : nano === 'unavailable' || nano === 'checking' ? 'idle' : 'warn'} title="Gemini Nano, the on-device model">Nano: {nanoLabel(nano)}</Chip>
      <Chip tone={appCheck.tone} title={appCheck.detail}>App Check: {appCheck.text}</Chip>
      <Chip tone="idle" title="Approximate data sent to the cloud this session">Cloud used {kbLabel(sum.cloudBytes)}</Chip>
      <label className="switch">
        <input type="checkbox" role="switch" checked={app.settings.privacy} onChange={e => actions.setPrivacy(e.target.checked)} />
        Never send my answers
      </label>
    </div>
  )
}

function Board({ route }: { route: string }) {
  const app = useApp()
  const checked = useDeviceChecked()
  const sum = summariseRoutes(app.routes)
  const idle = POLICY.every(f => !sum.last[f.feature])
  const progress = app.viva ? app.viva.order.map(id => app.viva!.progress[id]) : []
  return (
    <section className="board-wrap" aria-labelledby="board-title">
      <h2 id="board-title" className="sr-only">Routing Board: which path answered each feature</h2>
      <div className="slip-head">
        <p className="slip-caption" aria-hidden="true">Route slip: which path decided each feature</p>
        {idle && <p className="slip-note">Every answer shows whether your laptop or the cloud decided it, and how fast.</p>}
      </div>
      <ul className={idle ? 'board idle' : 'board'}>
        {POLICY.map(p => {
          const last = sum.last[p.feature]
          const mode = effectiveMode(p.feature, app.settings.privacy)
          const note = rowNote(p.feature, { online: app.online, privacy: app.settings.privacy, nano: checked ? app.device.availability : 'checking' })
          return (
            <li key={p.feature} title={`Offline: ${p.offline}. No Nano: ${p.noNano}`}>
              <span className="feat">{p.label}</span>
              <span className="mode">{modeLabel(mode)}</span>
              {last ? <SourceChip source={last.source} ms={last.ms} label={p.label} detachMs /> : <Chip tone="idle">not used yet</Chip>}
              <span className="lat" aria-hidden="true">{last ? `${last.ms} ms` : '\u00a0'}</span>
              <span className="row-note">{note}</span>
            </li>
          )
        })}
      </ul>
      {/* The answer to "why the cloud" belongs to the viva that raised it, not to every page the student visits afterwards. */}
      {route === 'viva' && <p className="why" role="status">{whyCloud(progress, app.device.availability === 'available')}</p>}
    </section>
  )
}

export default function RoutingBar({ route }: { route: string }) {
  return (
    <header className="bar">
      <div className="bar-top">
        <a href="#/" className="brand">Hot <span className="pen">Seat</span></a>
        <Nav route={route} />
      </div>
      <Board route={route} />
      <StatusCluster />
    </header>
  )
}
