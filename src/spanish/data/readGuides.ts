import type { VocabularyEntry } from '../../types'
import type { SpanishGuide } from '../types'
import { scenes } from '../guides'

// A lesson belongs to a specific dictionary entry, not just a spelling or family.
export function readGuides(entries: VocabularyEntry[], files: Record<string,string>) {
  const terms = new Map(entries.map(w => [w.id, w.term]))
  const guides = new Map<string, SpanishGuide>()
  for (const text of Object.values(files)) {
    for (const line of text.trim().split(/\r?\n/)) {
      const fields = line.split('|').map(value => value.trim())
      const [baseId, baseTerm, tags, expression, translationZh, tipZh] = fields
      if (fields.length !== 6 || fields.some(v => !v) || guides.has(baseId) || terms.get(baseId) !== baseTerm) {
        throw new Error('Invalid Spanish guide: ' + baseId)
      }
      const [first, second, extra] = tags.split(',')
      if (extra !== undefined || first === second || !scenes.includes(first) || !scenes.includes(second)) {
        throw new Error('Invalid Spanish scene: ' + baseId)
      }
      guides.set(baseId, { baseId, baseTerm, scenes: [first, second], expression, translationZh, tipZh })
    }
  }
  if (guides.size !== entries.length) throw new Error('Incomplete Spanish guides')
  return guides
}
