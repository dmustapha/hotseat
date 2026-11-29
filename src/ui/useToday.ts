// File: src/ui/useToday.ts
import { useState } from 'react'
import { dayNumber } from '../domain/ledger'

/** Today as a day number, read once per mounted screen (render stays pure). */
export const useToday = (): number => useState(() => dayNumber(Date.now()))[0]
