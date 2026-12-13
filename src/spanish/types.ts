export interface SpanishGrammar {
  gender?: 'masculine' | 'feminine' | 'common' | 'variable'
  number?: 'singular' | 'plural' | 'invariable'
  mood?: 'indicative' | 'infinitive'
  tense?: 'present' | 'preterite' | 'imperfect' | 'future'
  person?: 1 | 2 | 3
  pronoun?: string
  noteZh?: string
}

export interface SpanishCloze {
  id: string
  before: string
  answer: string
  after: string
  translationZh: string
  cueZh: string
  reviewed: boolean
  provenance: 'original'
  reviewVersion: 1
}

export interface SpanishGuide {
  baseId: string
  baseTerm: string
  scenes: [string, string]
  expression: string
  translationZh: string
  tipZh: string
}

export interface SpanishLearningData {
  /** Pre-revision-4 session snapshots may not yet contain this. */
  guide?: SpanishGuide
  lemmaId: string
  lemma: string
  kind: 'lemma' | 'form'
  grammar: SpanishGrammar
  grammarLabel: string
  eligible: boolean
  cloze: SpanishCloze
  sceneCloze?: SpanishCloze
  source: { url: string; revision: string; license: string }
}
