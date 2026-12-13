import type { SpanishCloze, SpanishGuide } from '../types'
import type { VocabularyEntry } from '../../types'
import { parseSentence } from './validate'
import { lexicalDiscriminators } from './context'

// Dedicated prompts when the conversational example uses a different
// inflection, has more than one occurrence or gives too little context.
const alternatives: Record<string, string> = {
  'basic-07': 'Te pido [perdón] por darte mal la dirección.|给你指错了路，我向你道歉。',
  'basic-12': '¿Puedo pedir algo [más] de beber?|我能再点些喝的吗？',
  'basic-19': '[Mañana] tengo un examen de español.|明天我有一场西语考试。',
  'time-01': 'Me gustan esos dos helados, pero solo puedo comprar [uno].|那两种冰淇淋我都喜欢，但只能买一个。',
  'time-21': 'Este [lunes] trabajo desde casa.|这个星期一我在家办公。',
  'people-22': '¿Hay descuento si soy [estudiante]?|如果我是学生，有优惠吗？',
  'places-21': '¡Que tengas un buen [viaje]!|祝你一路顺风！',
  'verbs-01': 'De mayor quiero [ser] profesor de música.|我长大后想当音乐老师。',
  'verbs-02': 'La salida debe [estar] al fondo del pasillo.|出口应该在走廊尽头。',
  'verbs-03': '¿Puedo [tener] una copia del informe?|能给我一份报告的副本吗？',
  'verbs-10': '¿Qué quiere [decir] esta frase?|这句话是什么意思？',
  'verbs-17': 'Me gusta [vivir] cerca de mi familia.|我喜欢住在家人附近。',
  'verbs-27': 'Aprendí a [querer] a mi nueva familia.|我学会了爱我的新家人。',
  'verbs-29': '¿Voy a [necesitar] cita previa para el análisis?|做这项化验需要提前预约吗？',
  'adjectives-07': 'Mi padre parece más [joven] con ese corte de pelo.|爸爸剪了这个发型显得更年轻。',
  'adjectives-23': 'Veo a mi hermano un poco [triste] hoy.|我看弟弟今天有点难过。',
  'adjectives-27': 'Tu abrigo es [igual] que el mío.|你的外套跟我的一样。',
  'world-19': 'Me gusta más el jersey [azul].|我更喜欢那件蓝色毛衣。',
  'world-25': 'Busco un bolso [marrón] para el viaje.|我在找一个旅行用的棕色包。',
}

const meanings: Record<string,string> = {
  'basic-07':'原谅', 'basic-08':'合适，方便', 'basic-09':'不好，不舒服', 'basic-10':'很，非常',
  'basic-11':'少，少量', 'basic-12':'更多，再一些', 'basic-13':'更少', 'basic-25':'全部',
  'people-04':'男孩（这里指小时候）', 'people-13':'弟弟（和后面的形容词连用）',
  'people-14':'姐姐（和后面的形容词连用）', 'people-24':'同事（与表示工作的词连用）',
  'food-06':'米', 'food-30':'菜肴', 'home-04':'洗手间', 'home-07':'桌子（这里指摆餐桌）',
  'body-12':'手（这里指帮忙）', 'body-26':'困意', 'places-02':'村镇，家乡', 'places-27':'票',
  'verbs-01':'是，成为', 'verbs-04':'做（这里指拍照）', 'verbs-08':'看，查看', 'verbs-10':'说（这里指意思是）',
  'verbs-13':'写，发消息', 'verbs-25':'接人', 'verbs-27':'爱',
  'adjectives-01':'好吃的', 'adjectives-02':'变质的', 'adjectives-24':'厌倦的', 'adjectives-30':'准备好的',
  'world-14':'天气', 'world-20':'青的，未成熟的',
}

const sceneHints: Record<string, string> = {
  'basic-30': '首字母 t', 'people-18': '首字母 e', 'places-22': '首字母 c',
  'home-18': '西班牙常用说法，首字母 o', 'verbs-25': '首字母 b', 'verbs-27': '首字母 q',
  'time-18': '首字母 m，共 7 个字母', 'food-22': '首字母 a', 'basic-07': '首字母 p',
  'body-21': '以 -a 结尾', 'verbs-04': '首字母 h', 'verbs-08': '首字母 m',
}

function markTarget(guide: SpanishGuide) {
  const { expression, baseTerm } = guide
  const tokens = [...expression.matchAll(/[\p{L}]+/gu)]
  const count = baseTerm.split(' ').length
  const hits = tokens.filter((token, i) => {
    const last = tokens[i+count-1]
    return last && expression.slice(token.index, last.index + last[0].length).toLowerCase() === baseTerm
  })
  if (hits.length !== 1) throw new Error('Ambiguous Spanish scene: ' + guide.baseId)
  const start = hits[0].index, end = start + baseTerm.length
  return expression.slice(0,start) + '[' + expression.slice(start,end) + ']' + expression.slice(end) + '|' + guide.translationZh
}

export function sceneCloze(base: VocabularyEntry, guide: SpanishGuide, grammarLabel: string): SpanishCloze {
  const sentence = parseSentence(alternatives[base.id] ?? markTarget(guide), base.term)
  const hint = sceneHints[base.id] ?? lexicalDiscriminators[base.id]
  const meaning = meanings[base.id] ?? base.meaningZh
  const cueZh = (hint ? hint + '；' : '') + '本句：' + meaning + '；' + grammarLabel
  return { id: 'es:scene:v1:' + base.id, ...sentence, cueZh, reviewed: true, provenance: 'original', reviewVersion: 1 }
}
