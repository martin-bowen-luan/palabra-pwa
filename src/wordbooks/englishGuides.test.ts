import { expect, it } from 'vitest'
import { englishWordbookBundle } from '../data/englishVocabulary'
import { projectWordbook } from './catalog'
import { englishGuide, englishTags } from './englishGuides'

it('provides tags and a reading cue for every English book entry using the displayed sense', () => {
  const { books, words } = englishWordbookBundle
  const entries = books.flatMap(book => projectWordbook(words,book))
  expect(entries.length).toBe(5663)
  expect(entries.filter(w => !englishTags(w).length || !englishGuide(w).includes(w.term)).map(w=>w.term)).toEqual([])
  const lookup = (term:string) => entries.find(w=>w.term===term)!
  expect(englishTags(lookup('soluble'))).toContain('形容词')
  expect(englishTags(lookup('soluble'))).not.toContain('名词')
  expect(englishTags(lookup('due diligence'))).toContain('多词表达')
  expect(englishGuide(lookup('altitude'))).toContain('altitude of')
  expect(englishTags({...lookup('soluble'),partOfSpeech:'vt.& vi.'})).toEqual(expect.arrayContaining(['及物动词','不及物动词']))
  expect(englishTags({...lookup('soluble'),partOfSpeech:'adv.'})).not.toContain('动词')
  expect(englishTags(lookup('give'))).toContain('动词')
  expect(englishGuide(lookup('go'))).not.toContain('复数')
  expect(englishGuide(lookup('shoe'))).not.toContain('shodshoed')
  expect(englishGuide(lookup('wash'))).not.toContain('动作的对象')
})
