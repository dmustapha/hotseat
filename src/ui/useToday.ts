// File: src/ui/useToday.ts
import { useState } from 'react'
import { localDayNumber } from '../domain/ledger'

/** Today as a day number, read once per mounted screen (render stays pure). */
export const useToday = (): number => useState(() => localDayNumber(Date.now()))[0]
