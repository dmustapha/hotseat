import { useEffect, useRef, useState } from 'react'
// File: src/ui/RoutingBar.tsx
import { POLICY, effectiveMode, summariseRoutes, whyCloud } from '../domain/routing'
import type { Feature } from '../domain/types'
import { actions } from '../store/session-store'
import { Chip, SourceChip } from './Chip'
import LogoMark from './LogoMark'
import Nav from './Nav'
import { useDeviceChecked } from './deviceChecked'
import { useApp } from './hooks'
import { kbLabel, modeLabel, nanoLabel, rowNote } from './labels'
import { useAppCheck } from './useAppCheck'

function PrivacySwitch() {
  const app = useApp()
  return (
    <label className="switch privacy">
      <input type="checkbox" role="switch" checked={app.settings.privacy} onChange={e => actions.setPrivacy(e.target.checked)} />
      Never send my answers
    </label>
  )
}

const SHORT: Record<Feature, string> = { forge: 'Forge', marking: 'Marking', appeal: 'Appeals', report: 'Report' }

function Segment({ feature, label }: { feature: Feature; label: string }) {
  const app = useApp()
  const last = summariseRoutes(app.routes).last[feature]
  const mode = effectiveMode(feature, app.settings.privacy)
  const key = last ? `${feature}-${last.source}-${app.routes.filter(r => r.feature === feature).length}` : 'idle'
  return (
    <li key={key} className={last ? 'seg used' : 'seg'}>
      <span className="feat"><span aria-hidden="true">{SHORT[feature]}</span><span className="sr-only">{label}</span></span>
      <span className="mode">{modeLabel(mode)}</span>
      {last ? <SourceChip source={last.source} ms={last.ms} label={label} detachMs /> : <Chip tone="idle">not used yet</Chip>}
      <span className="lat" aria-hidden="true">{last ? `${last.ms} ms` : '\u00a0'}</span>
    </li>
  )
}

/** The path ribbon: always on screen, one line, it says which path (laptop or cloud) decided each feature and how fast. The full board opens on demand. */
function PathRibbon({ route }: { route: string }) {
  const app = useApp()
  const appCheck = useAppCheck()
  const checked = useDeviceChecked()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false)
        root.current?.querySelector<HTMLElement>('.ribbon-more')?.focus()
      }
    }
    const onDown = (e: MouseEvent): void => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [open])
  const sum = summariseRoutes(app.routes)
  const nano = checked ? app.device.availability : 'checking'
  const progress = app.viva ? app.viva.order.map(id => app.viva!.progress[id]) : []
  return (
    <section className="ribbon" aria-labelledby="board-title" ref={root}>
      <h2 id="board-title" className="sr-only">Routing Board: which path answered each feature</h2>
      <p className="ribbon-cap" aria-hidden="true">Path</p>
      <ul className="board">
        {POLICY.map(p => <Segment key={p.feature} feature={p.feature} label={p.label} />)}
      </ul>
      <div className="status" role="group" aria-label="Connection, device and privacy">
        <Chip tone={app.online ? 'ok' : 'off'}>{app.online ? 'Online' : 'Offline'}</Chip>
        <Chip tone="idle" title="Approximate data sent to the cloud this session">Cloud used {kbLabel(sum.cloudBytes)}</Chip>
        <button className={appCheck.tone === 'warn' ? 'ribbon-more quiet attn' : 'ribbon-more quiet'} aria-expanded={open} aria-controls="board-pop" onClick={() => setOpen(!open)}>Details{appCheck.tone === 'warn' && <span className="attn-note"> (appeals need a registered browser; marking still works)</span>}</button>
      </div>
      {open && (
        <div id="board-pop" className="board-pop">
          <ul>
            {POLICY.map(p => (
              <li key={p.feature}>
                <strong>{p.label}</strong>
                <span>{rowNote(p.feature, { online: app.online, privacy: app.settings.privacy, nano: nano }) || `Offline: ${p.offline}. No Nano: ${p.noNano}.`}</span>
              </li>
            ))}
          </ul>
          <div className="pop-chips">
            <Chip tone={nano === 'available' ? 'ok' : nano === 'unavailable' || nano === 'checking' ? 'idle' : 'warn'} title="Gemini Nano, the on-device model">Nano: {nanoLabel(nano)}</Chip>
            <Chip tone={appCheck.tone} title={appCheck.detail}>App Check: {appCheck.text}</Chip>
          </div>
          {route === 'viva' && <p className="why" role="status">{whyCloud(progress, app.device.availability === 'available')}</p>}
        </div>
      )}
    </section>
  )
}

export default function RoutingBar({ route }: { route: string }) {
  return (
    <header className="bar">
      <div className="bar-top">
        <a href="#/" className="brand" aria-label="Hot Seat, home"><LogoMark className="logo-mark" /><span aria-hidden="true">Hot <span className="pen">Seat</span></span></a>
        <Nav route={route} />
        <PrivacySwitch />
      </div>
      <PathRibbon route={route} />
    </header>
  )
}
