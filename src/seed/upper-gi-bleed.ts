// File: src/seed/upper-gi-bleed.ts
import { verifyForged } from '../domain/forge'
import type { Rubric } from '../domain/types'

export const SEED_NOTES = [
  'Upper GI bleed: initial management (DRAFT notes, not signed).',
  'Secure IV access with two large-bore cannulae and send bloods for group and crossmatch.',
  'Use a restrictive transfusion strategy: transfuse when haemoglobin falls below 7 g/dL.',
  'Start a proton pump inhibitor, for example IV pantoprazole, before endoscopy.',
  'Arrange urgent endoscopy within 24 hours of presentation.',
  'Risk-stratify with the Glasgow-Blatchford score to decide who can go home.',
  'Identify and stop or reverse anticoagulants, antiplatelets and NSAIDs, for example warfarin and aspirin.',
].join('\n')

const RAW = {
  topic: 'Upper GI bleed: initial management',
  points: [
    {
      text: 'Secure IV access with two large-bore cannulae',
      noteLine: 'Secure IV access with two large-bore cannulae and send bloods for group and crossmatch.',
      ask: 'He is vomiting blood. What is the first thing you do for access?',
      cue: 'What kind of access, and how many?',
      groups: [{ terms: ['cannula*', 'access', 'iv line'] }, { terms: ['two', '2', 'large', 'wide', 'bore', 'big'] }],
    },
    {
      text: 'Transfuse when haemoglobin falls below 7 g/dL (restrictive strategy)',
      noteLine: 'Use a restrictive transfusion strategy: transfuse when haemoglobin falls below 7 g/dL.',
      ask: 'When do you give blood?',
      cue: 'At what haemoglobin?',
      groups: [{ terms: ['transfus*', 'blood', 'haemoglobin', 'hemoglobin', 'hb'] }, { terms: ['7', 'seven'] }],
    },
    {
      text: 'Start a proton pump inhibitor',
      noteLine: 'Start a proton pump inhibitor, for example IV pantoprazole, before endoscopy.',
      ask: 'What drug do you start for the stomach?',
      cue: 'Which class of drug, and by which route?',
      groups: [{ terms: ['ppi', 'proton pump', 'omeprazole', 'pantoprazole', 'esomeprazole'] }],
    },
    {
      text: 'Urgent endoscopy within 24 hours',
      noteLine: 'Arrange urgent endoscopy within 24 hours of presentation.',
      ask: 'How do you find the source?',
      cue: 'Within what time?',
      groups: [{ terms: ['endoscop*', 'gastroscop*', 'ogd', 'scope'] }, { terms: ['24', 'twenty four', 'same day', 'within a day'] }],
    },
    {
      text: 'Risk-stratify with the Glasgow-Blatchford score',
      noteLine: 'Risk-stratify with the Glasgow-Blatchford score to decide who can go home.',
      ask: 'How do you decide who can go home?',
      cue: 'Which named score?',
      groups: [{ terms: ['blatchford', 'gbs', 'rockall'] }],
    },
    {
      text: 'Identify and stop or reverse anticoagulants, antiplatelets or NSAIDs',
      noteLine: 'Identify and stop or reverse anticoagulants, antiplatelets and NSAIDs, for example warfarin and aspirin.',
      ask: 'What do you ask about in the drug history, and what do you do about it?',
      cue: 'Which drug classes, and stop or reverse them?',
      groups: [{ terms: ['warfarin', 'anticoag*', 'nsaid*', 'aspirin', 'clopidogrel', 'antiplatelet*', 'vitamin k', 'pcc', 'reverse*'] }],
    },
  ],
}

/** The seed goes through the same receipt check as a cloud rubric. Always a draft. */
export function seedRubric(): Rubric {
  const result = verifyForged(RAW, SEED_NOTES, 'seed-upper-gi-bleed', 'seed')
  if (!result.rubric) throw new Error(`Seed failed its own receipts: ${result.error}`)
  return { ...result.rubric, draft: true }
}
