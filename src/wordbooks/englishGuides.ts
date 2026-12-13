import type { VocabularyEntry } from '../types'

const parts: Record<string, string> = {
  n:'名词', v:'动词', vt:'及物动词', vi:'不及物动词', adj:'形容词', adv:'副词',
  pron:'代词', prep:'介词', conj:'连词', num:'数词', aux:'助动词', int:'感叹词',
  abbr:'缩写', det:'限定词', art:'冠词', 'link-v':'系动词',
}

// Only use fields of the projected entry. A shared ID can have a different
// displayed term, sense and example in each of the three books.
export function englishTags(word: VocabularyEntry): string[] {
  const tags = new Set<string>()
  if (/\s/.test(word.term)) tags.add('多词表达')
  if (word.term.includes('-')) tags.add('连字符词')
  const codes = word.partOfSpeech.toLowerCase().match(/\b(?:link-v|[a-z]+)\./g) ?? []
  for (const code of codes) {
    const label = parts[code.slice(0,-1)]
    if (label) tags.add(label)
  }
  if (codes.some(code => ['vt.','vi.','aux.','link-v.'].includes(code))) tags.add('动词')
  if (word.meaningZh.startsWith('abbr.')) tags.add('缩写')
  if (!tags.size) tags.add('单词')
  if (word.spellingVariants?.length) tags.add('拼写变体')
  if (word.specialForms?.length) tags.add('特殊变形')
  if (word.relatedTerms?.length) tags.add('近义词')
  if (word.derivedTerms?.length) tags.add('派生词')
  if (word.roots?.length) tags.add('词根')
  return [...tags]
}

const cues: Record<string,string> = {
  '多词表达':'先把它当作一个整体理解，再看它在句中和哪些词搭配。',
  '连字符词':'注意连字符连接的两部分，拼写时保留连接符。',
  '及物动词':'练习时带上动作的对象，看看谁对什么做了这个动作。',
  '不及物动词':'这种用法不直接带宾语，可以一起记后面的介词或状语。',
  '系动词':'留意后面说明主语状态或身份的词。',
  '助动词':'和后面的动词一起读，注意它表达的时态或语气。',
  '动词':'看谁做了这个动作，再找出句中表示时间的词。',
  '名词':'看前后有哪些词在限定或描述它，连在一起读。',
  '形容词':'先找到它描述的人或事物，再把两者放在一起记。',
  '副词':'看它修饰哪个动作、状态或整句话，体会它增加的意思。',
  '代词':'试着把它换成具体的人或事物，看它在句中指谁或什么。',
  '介词':'把它和后面的词一起读，留意它表达的关系。',
  '连词':'看看它连接的前后两部分有什么关系。',
  '数词':'留意它表示的数量或顺序，连同单位一起读。',
  '感叹词':'结合说话时的语气，想想什么场合会用到它。',
  '缩写':'留意全称和缩写的对应关系，结合这本词书的语境记意思。',
  '冠词':'和后面的名词一起记，看看说的是特定对象还是泛指。',
  '限定词':'找出它限定的名词，注意这个名词的单复数。',
  '单词':'结合例句和译文确定词义，再遮住中文回想整句话。',
}

// Quote only the immediate context, never infer that a fragment is an idiom.
export function englishGuide(word: VocabularyEntry) {
  const [tag] = englishTags(word)
  const { term } = word
  const prompt = cues[tag]
  if (tag === '多词表达') return term + ' 由 ' + term.trim().split(/\s+/).length + ' 个词组成。' + prompt
  for (const example of word.examples.slice(0,3)) {
    const tokens: string[] = example.text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []
    const index = tokens.indexOf(term)
    if (index < 0 || tokens.length < 2) continue
    const snippet = tokens.slice(Math.max(0,index-2),index+3).join(' ')
    if (example.text.includes(snippet)) return '例句片段「' + snippet + '」。试着结合前后文，判断 ' + term + ' 在这里的意思。'
  }
  return term + ' · ' + (tag === '单词' ? '' : '学习' + tag + '时，') + prompt
}
