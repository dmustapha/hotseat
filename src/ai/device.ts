// File: src/ai/device.ts
export type DeviceAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available'

interface LanguageModelStatic {
  availability(options?: unknown): Promise<DeviceAvailability>
}

const globalLM = (): LanguageModelStatic | undefined => (globalThis as unknown as { LanguageModel?: LanguageModelStatic }).LanguageModel

const OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
}

export function nanoPresent(): boolean {
  return globalLM() !== undefined
}

/** Own availability check. Never trust ONLY_ON_DEVICE alone: it falls back to the cloud when LanguageModel is missing. */
export async function deviceAvailability(): Promise<DeviceAvailability> {
  const lm = globalLM()
  if (!lm) return 'unavailable'
  try {
    return await lm.availability(OPTIONS)
  } catch {
    return 'unavailable'
  }
}

export class DeviceUnavailableError extends Error {
  constructor() {
    super('On-device model is not ready. "Never send my answers" is on, so nothing was sent.')
  }
}
