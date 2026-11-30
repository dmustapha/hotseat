// Shared helpers for the round-2 adversarial stress files (src/**/stress2-*.test.ts): a seeded PRNG so every
// failure reproduces, and a tiny fuzz log the findings file points at.
import { appendFileSync } from 'node:fs'
export const SEED = 20261130

/** mulberry32: small, fast, deterministic. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rand = () => number
export const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]
export const int = (r: Rand, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1))
export const chance = (r: Rand, p: number): boolean => r() < p

/** When STRESS2_FUZZ_LOG names a file, every fuzz class appends "seed class cases" to it (used to write round2-fuzz.log). */
export function logFuzz(cls: string, cases: number): void {
  const file = process.env.STRESS2_FUZZ_LOG
  if (file) appendFileSync(file, `seed=${SEED} class=${cls} cases=${cases}\n`)
}
