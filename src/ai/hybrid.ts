// File: src/ai/hybrid.ts
import { InferenceMode, InferenceSource, Schema, getGenerativeModel } from 'firebase/ai'
import type { GenerativeModel } from 'firebase/ai'
import { getToken } from 'firebase/app-check'
import { ai, appCheck } from '../firebase'
import { deviceAvailability } from './device'
import { CLOUD_MODEL } from './models'
import type { Feature, Mode, RouteEvent, Source } from '../domain/types'


const MODES = {
  prefer_on_device: InferenceMode.PREFER_ON_DEVICE,
  only_on_device: InferenceMode.ONLY_ON_DEVICE,
  only_in_cloud: InferenceMode.ONLY_IN_CLOUD,
  prefer_in_cloud: InferenceMode.PREFER_IN_CLOUD,
} as const

export interface CallResult {
  text: string
  source: Source
  ms: number
  bytes: number
}

export interface CallOptions {
  feature: Feature
  mode: Mode
  schema: Schema
  system: string
  prompt: string
  /** Cloud model for this call. Defaults to CLOUD_MODEL (the appeals model is APPEALS_MODEL in models.ts, ADR-E1). */
  cloudModel?: string
  /** Diagnostics calls (the #/smoke page) must not appear on the Routing Board as real marks. */
  diagnostic?: boolean
  /**
   * Reads the "Never send my answers" switch as it is at the moment of sending. The model is built and the device is
   * woken before the request goes out (awaits in between), so a switch flipped there is honoured here, last: any mode
   * that could reach the cloud is refused with nothing sent (stress round 2).
   */
  isPrivate?: () => boolean
}

const models = new Map<string, GenerativeModel>()
const schemaIds = new WeakMap<object, number>()
let nextSchemaId = 1
const schemaId = (s: Schema): number => {
  let id = schemaIds.get(s)
  if (id === undefined) {
    id = nextSchemaId++
    schemaIds.set(s, id)
  }
  return id
}

const listeners = new Set<(e: RouteEvent) => void>()

export function onRoute(fn: (e: RouteEvent) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function modelFor(o: CallOptions): GenerativeModel {
  const cloudModel = o.cloudModel ?? CLOUD_MODEL
  const key = `${o.feature}|${o.mode}|${schemaId(o.schema)}|${o.system.length}|${cloudModel}`
  const cached = models.get(key)
  if (cached) return cached
  const model = getGenerativeModel(ai, {
    mode: MODES[o.mode],
    inCloudParams: {
      model: cloudModel,
      systemInstruction: o.system,
      generationConfig: { responseMimeType: 'application/json', responseSchema: o.schema },
    },
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
        initialPrompts: [{ role: 'system', content: [{ type: 'text', value: o.system }] }],
      },
      promptOptions: { responseConstraint: o.schema },
    },
  })
  models.set(key, model)
  return model
}

const utf8 = (s: string): number => new TextEncoder().encode(s).length

const initialised = new WeakSet<GenerativeModel>()

/**
 * initializeDeviceModel is required per model instance (SDK PR 9800). It runs here, inside the click that
 * triggered the call, but only when the on-device model is already downloaded: this never blocks on a
 * download (the Home wake button owns the download).
 */
async function ensureDevice(model: GenerativeModel, mode: Mode): Promise<void> {
  if (mode === 'only_in_cloud' || initialised.has(model)) return
  if ((await deviceAvailability()) !== 'available') return
  initialised.add(model)
  try {
    await model.initializeDeviceModel(() => undefined)
  } catch {
    initialised.delete(model)
  }
}

/** A hung cloud request (seen with gemini-3.8-flash on 2026-11-29) must surface as an error, never freeze the UI. */
export const CLOUD_TIMEOUT_MS = 25_000
/**
 * Calls that may run on the laptop get a longer ceiling (a cold Nano create took about 10 s on the demo Mac), but
 * never none: a hung on-device or prefer_in_cloud call would otherwise leave the viva stuck on "Marking" for good.
 */
export const DEVICE_TIMEOUT_MS = 45_000

function withTimeout<T>(p: Promise<T>, ms: number, who: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`The ${who} did not answer within ${ms / 1000} seconds.`)), ms)
  })
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer))
}

/** One single-turn structured call. Reads inferenceSource and publishes a RouteEvent. */
export async function callFeature(o: CallOptions): Promise<CallResult> {
  const started = performance.now()
  const model = modelFor(o)
  const cloudOnly = o.mode === 'only_in_cloud'
  const work = ensureDevice(model, o.mode).then(() => {
    if (o.isPrivate?.() && o.mode !== 'only_on_device') throw new Error('"Never send my answers" was switched on, so nothing was sent.')
    return model.generateContent(o.prompt)
  })
  const result = await withTimeout(work, cloudOnly ? CLOUD_TIMEOUT_MS : DEVICE_TIMEOUT_MS, cloudOnly ? 'cloud model' : 'model')
  const text = result.response.text()
  const source: Source = result.response.inferenceSource === InferenceSource.ON_DEVICE ? 'on_device' : 'in_cloud'
  const ms = Math.round(performance.now() - started)
  const bytes = source === 'in_cloud' ? utf8(o.system) + utf8(o.prompt) + utf8(text) : 0
  const event: RouteEvent = { feature: o.feature, mode: o.mode, source, ms, bytes, at: Date.now() }
  if (!o.diagnostic) listeners.forEach(fn => fn(event))
  // Defence in depth for SDK issue 10635: an on-device-only call that the cloud answered is discarded, never used.
  if (o.mode === 'only_on_device' && source !== 'on_device') throw new Error('The cloud answered an on-device-only call, so the result was discarded.')
  return { text, source, ms, bytes }
}

/** Reports whether App Check can mint a token on this origin (a 403 on a hosted URL shows up here first). */
export async function appCheckStatus(): Promise<string> {
  try {
    const t = await getToken(appCheck, false)
    return t.token.length > 0 ? 'ok' : 'no token'
  } catch (e) {
    return e instanceof Error ? e.message : String(e)
  }
}

/** Start the one-time on-device download and warm a model. MUST be called from a user gesture (SDK PR 9800). */
export async function wakeDeviceModel(onProgress: (fraction: number) => void): Promise<void> {
  const probe = modelFor({
    feature: 'marking',
    mode: 'prefer_on_device',
    schema: Schema.object({ properties: { ok: Schema.boolean() } }),
    system: 'Warm-up. Reply with JSON {"ok": true}.',
    prompt: 'warm up',
  })
  await probe.initializeDeviceModel(onProgress)
}
