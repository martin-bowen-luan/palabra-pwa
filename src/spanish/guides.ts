import type { VocabularyEntry } from '../types'

export const scenes = '打招呼、介绍自己、家人朋友、礼貌请求、表达喜好、日常作息、描述人物、数量比较、日期时间、约见安排、点餐、买菜做饭、购物付款、家居生活、衣着用品、学校学习、职场沟通、问路、交通出行、旅行住宿、身体感受、看病、运动休闲、天气季节、自然景物、颜色外观、位置方向、情绪状态、交流回应、讲述经历'.split('、')

export const tenses = {
  present: { label: '现在时', cue: '平时', note: '说现在的情况或经常做的事，常见时间词是 cada día（每天）。' },
  preterite: { label: '简单过去时', cue: '那一次', note: '把过去的事当作一件完整的事来讲，常见线索是 ayer（昨天）。' },
  imperfect: { label: '过去未完成时', cue: '以前常常', note: '描写过去的背景或习惯，像 antes（以前）那样把听者带回当时。' },
  future: { label: '简单将来时', cue: '将来', note: '可以说将来会做的事，例如接 mañana（明天）。也能用来表达推测。' },
}
const tenseKeys = Object.keys(tenses) as (keyof typeof tenses)[]
const genderTags = { masculine: '阳性', feminine: '阴性', common: '通性', variable: '阴阳两性均可' }

export function grammarTags(word: VocabularyEntry) {
  const data = word.spanishData
  if (!data) return [word.partOfSpeech]
  const g = data.grammar
  const tags = [word.partOfSpeech]
  if (data.kind === 'lemma') tags.push('基础词')
  if (g.mood === 'infinitive') tags.push('动词原形')
  if (g.tense) {
    const label = tenses[g.tense].label
    tags.push(label)
    if (g.person === 1 && g.number === 'singular') tags.push(label + '（我）')
  }
  if (g.gender) tags.push(genderTags[g.gender])
  if (g.number) tags.push(({singular:'单数', plural:'复数', invariable:'不变形'})[g.number])
  return tags
}

export function guideOptions(words: VocabularyEntry[]) {
  const topics = new Set<string>(), grammar = new Set<string>()
  for (const word of words) {
    word.spanishData?.guide?.scenes.forEach(tag => topics.add(tag))
    grammarTags(word).forEach(tag => grammar.add(tag))
  }
  const ordered = new Set(['基础词','动词原形',...tenseKeys.flatMap(key => [tenses[key].label,tenses[key].label + '（我）']),...grammar])
  return { scenes: scenes.filter(s => topics.has(s)), grammar: [...ordered].filter(s => grammar.has(s)) }
}

// A plain category is also a valid scope, so pre-existing device settings remain valid.
export function spanishScope(category: string, scene: string, grammar: string) {
  return [category === '全部' ? '' : category, scene && '场景·'+scene, grammar && '语法·'+grammar].filter(Boolean).join(' / ')
}

export function matchesSpanishScope(word: VocabularyEntry, scope = ''): boolean {
  return !scope || scope.split(' / ').every(key => {
    if (key.startsWith('场景·')) return word.spanishData?.guide?.scenes.includes(key.slice(3))
    if (key.startsWith('语法·')) return grammarTags(word).includes(key.slice(3))
    return word.category === key
  })
}

// Lenient accents are for browsing only. ñ and n remain distinct letters.
function searchable(text: string) {
  return text.normalize('NFC').toLowerCase().replace(/[áéíóúü]/g, c => 'aeiouu'['áéíóúü'.indexOf(c)])
}

export function filterSpanish(words: VocabularyEntry[], query: string, scope: string) {
  const pool = scope ? words.filter(word => matchesSpanishScope(word, scope)) : words
  const needle = searchable(query.trim())
  if (!needle) return pool
  const tokens = needle.split(/\s+/)
  const exact = query.trim().normalize('NFC').toLowerCase()
  const results: { word: VocabularyEntry; rank: number }[] = []
  for (const word of pool) {
    const data = word.spanishData, guide = data?.guide
    const term = searchable(word.term)
    const head = searchable([term, word.meaningZh, word.category, data?.lemma, data?.grammarLabel,
      ...grammarTags(word), ...(guide?.scenes ?? [])].join(' '))
    // A shared usage note is one hit, not 25 copies of the same example.
    const notes = guide && data?.kind === 'lemma' ? searchable([guide.baseTerm,guide.expression,guide.translationZh,guide.tipZh].join(' ')) : ''
    if (!tokens.every(t => head.includes(t) || ((tokens.length > 1 || t.length > 1) && notes.includes(t)))) continue
    const rank = word.term.toLowerCase() === exact ? 0 : term === needle ? 1 : word.meaningZh === needle ? 2 :
      term.startsWith(needle) ? 3 : term.includes(needle) ? 4 : head.includes(needle) ? 5 : notes.includes(needle) ? 6 : 7
    results.push({ word, rank })
  }
  return results.sort((a,b) => a.rank-b.rank).map(r => r.word)
}

export function tenseSeries(word: VocabularyEntry, words: VocabularyEntry[]) {
  const data = word.spanishData
  if (!data?.grammar.mood) return []
  const { person = 1, number = 'singular' } = data.grammar
  const sameSpeaker = words.filter(w => {
    const d = w.spanishData
    return d?.lemmaId === data.lemmaId && d.grammar.person === person && d.grammar.number === number
  })
  return tenseKeys.flatMap(tense => sameSpeaker.filter(w => w.spanishData!.grammar.tense === tense))
}

const specialUses: Record<string, string> = {
  padres: '也可以合指父母，不能只按“爸爸”的复数来理解。',
  abuelos: '也可以合指祖父母或外祖父母。',
  sueños: '这里是睡觉时做的梦。想说犯困，用单数 tener sueño。',
  esposos: '在这句话里指几位丈夫，在别处也可以指一对夫妇。',
  manos: '和 la mano 一样，词尾是 o，仍按阴性搭配。',
  jóvenes: '复数多了一个音节，写上重音符号才能保留原来的重读位置。',
  aguas: '这里指水域。单数说 el agua，复数恢复用阴性冠词 las。',
}

// Explain the attested spelling. These patterns never generate an answer.
const futureStems: Record<string,string> = {
  tener:'tendr', venir:'vendr', decir:'dir', hacer:'har', poder:'podr', querer:'querr',
}
const stemChanges: Record<string,string> = {
  tener:'tien', venir:'vien', decir:'dic', querer:'quier', cerrar:'cierr',
  encontrar:'encuentr', dormir:'duerm', poder:'pued',
}
const pastStems: Record<string,string> = {
  tener:'tuv', venir:'vin', hacer:'hic', poder:'pud', querer:'quis', decir:'dij', estar:'estuv',
}

function spellingTip(base: string, term: string, tense: keyof typeof tenses) {
  const stem = base.slice(0,-2)
  const split = (prefix: string) => {
    if (!prefix || !term.startsWith(prefix) || prefix === term) return ''
    const changed = prefix !== base && prefix !== stem
    return (changed ? '这里用 ' + prefix + '-，' : '') +
      (prefix === base ? '原形后加 ' : '词尾是 ') + '-' + term.slice(prefix.length) + '。'
  }
  if (tense === 'future') return split(futureStems[base] ?? base)
  if (tense === 'imperfect') {
    if (['ser','ir','ver'].includes(base)) return '这是不规则变化，建议和 era、iba、veía 三组一起记。'
    return split(stem)
  }
  if (tense === 'preterite') {
    if (base === 'hacer' && term === 'hizo') return '注意第三人称单数中 c 变为 z。'
    if (base === 'dormir' && term.startsWith('durm')) return split('durm')
    if (base === 'leer' && term.includes('y')) return '这里的 i 变成 y，和 leyó、leyeron 一起记。'
    if (term === 'pagué' || term === 'busqué') return '为了保留原来的发音，写成 ' + term.slice(0,-1) + '- 再加 -é。'
    if (base === 'ver') return '注意 vi 和 vio 都不写重音符号。'
    return split(pastStems[base] ?? stem)
  }
  if (['ser','ir','estar'].includes(base)) return '这是不规则动词，和主语一起记。'
  if (['tengo','vengo','hago','digo'].includes(term)) return '注意第一人称单数的 -go。'
  const changed = stemChanges[base]
  return split(changed && term.startsWith(changed) ? changed : stem)
}

export function formNote(word: VocabularyEntry): string {
  const data = word.spanishData
  if (!data?.guide) return ''
  const { grammar: g, guide: { baseTerm } } = data
  const { term } = word
  if (g.tense) {
    const subject = g.pronoun + ' ' + term
    let note = tenses[g.tense].note
    if (g.tense === 'preterite' && ['ir','ser'].includes(baseTerm)) {
      note = 'ser 和 ir 的简单过去时同形。表示身份用 ser，表示去某地用 ir。这里用的是 ' + baseTerm + '。'
    } else if (g.number === 'plural' && g.person === 1 && ['present','preterite'].includes(g.tense)
        && (baseTerm.endsWith('ar') || baseTerm.endsWith('ir')) && !['estar','dar','ir','venir','decir'].includes(baseTerm)) {
      note = '现在时和简单过去时在这里同形。看上下文是在说平时，还是过去完成的一件事。'
    }
    const tip = spellingTip(baseTerm, term, g.tense)
    return subject + ' · ' + tenses[g.tense].label + '。' + note + tip
  }
  if (g.mood === 'infinitive') return term + ' 是动词原形。'
  const plural = g.number === 'plural'
  if (word.partOfSpeech === '名词' && g.gender) {
    const article = ['agua','hambre'].includes(term) ? 'el' :
      g.gender === 'feminine' ? (plural ? 'las' : 'la') :
      g.gender === 'masculine' || term === 'mares' || term === 'azúcares' ? (plural ? 'los' : 'el') :
      (plural ? 'los / las' : 'el / la')
    const detail = specialUses[term] ?? (plural && term === baseTerm ? '单复数写法相同，看冠词来区分。' :
      plural && baseTerm.endsWith('z') && term.endsWith('ces') ? '词尾 z 变成 c，再加 es。' : '')
    return article + ' ' + term + (detail ? '。' + detail : '')
  }
  if (term === 'una') return 'una 指代阴性名词中的一个，对应阳性形式 uno。'
  if (word.partOfSpeech === '形容词' && g.gender) {
    const agreement = genderTags[g.gender] + (plural ? '复数' : '单数')
    const rule = baseTerm.endsWith('z') && term.endsWith('ces') ? '词尾 z 变成 c，再加 es。' :
      g.gender === 'feminine' && term === baseTerm ? '这里的阴性和阳性单数写法相同。' : ''
    return term + ' 可与' + agreement + '名词搭配。' + rule
  }
  return ''
}
