export const skills = {
  habit: '平时我做什么',
  pastYo: '昨天我做了什么',
  pastShe: '昨天他或她做了什么',
  pastTu: '昨天你做了什么',
  planYo: '我的打算',
  planTu: '你的打算',
  planShe: '他或她的打算',
}
export type Skill = keyof typeof skills
export type LessonId = '1' | '2' | '3'
export type RouteId = LessonId | 'review'
type Example = [string, string]
export interface Lesson {
  title: string
  goal: string
  rule: string
  examples: Example[]
  writing: string
  samples: Example[]
  deck: string[]
}
export const lessons: Record<LessonId, Lesson> = {
  '1': {
    title: '平时和昨天',
    goal: '用同一个动词，讲习惯和已完成的事。',
    rule: '规则动词去掉 -ar。平时我做，用 -o。昨天我做完了，用简单过去时 -é。重音也要写出来。',
    examples: [
      ['Normalmente trabajo en la oficina.', '我平时在办公室工作。'],
      ['Ayer trabajé en casa.', '昨天我在家工作。'],
      ['Anoche estudié una hora.', '昨晚我学了一个小时。'],
    ],
    writing: '写两句话，讲讲平时的一个习惯和昨天的一次不同经历。',
    samples: [
      [
        'Suelo ir al trabajo en autobús. Ayer tomé el tren.',
        '我通常坐公交车上班，昨天坐了火车。suelo + 原形表示“我通常会”。',
      ],
      ['Estudio español por la mañana. Ayer estudié por la noche.', '我平常早上学西语，昨天晚上才学。'],
    ],
    deck: ['train', 'office', 'hours', 'night', 'bread', 'study'],
  },
  '2': {
    title: '谁做了这件事？',
    goal: '时间不变，分清我、你和她。',
    rule: '规则 -ar 动词讲已经做完的事，yo 用 -é，tú 用 -aste，él、ella 或 usted 用 -ó。对话里可以省略主语。',
    examples: [
      ['Compré un billete.', '我买了一张票。'],
      ['¿Compraste el billete de vuelta?', '你买返程票了吗？'],
      ['Ana compró dos billetes.', '安娜买了两张票。'],
    ],
    writing: '写两句话，说昨天你做了什么，再说朋友做了什么。也可以用问句问对方。',
    samples: [
      ['Ayer trabajé en casa. Ana trabajó en la oficina.', '昨天我在家工作，安娜在办公室上班。'],
      ['Hablé con Pablo. ¿Tú hablaste con él?', '我跟巴勃罗说过话了。你跟他谈过吗？'],
    ],
    deck: ['ticket', 'callYou', 'talk', 'ana', 'homeYou', 'shop'],
  },
  '3': {
    title: '明天有什么打算？',
    goal: '用 ir a 加动词原形，说出自己的安排。',
    rule: '计划做某件事，先让 ir 跟人称变化，接上 a，最后的动词保留原形。比如 voy a estudiar，别漏掉中间的 a。',
    examples: [
      ['Mañana voy a trabajar en casa.', '明天我打算在家工作。'],
      ['¿Vas a estudiar esta noche?', '你今晚打算学习吗？'],
      ['Lucía va a comprar pan.', '露西娅打算买面包。'],
    ],
    writing: '写出你明天打算做的一件事，再问朋友有什么安排。',
    samples: [
      ['Voy a estudiar en la biblioteca. ¿Vas a venir?', '我打算去图书馆学习，你要来吗？'],
      ['Mañana voy a trabajar en casa. ¿Qué vas a hacer tú?', '明天我打算在家工作，你准备做什么？'],
    ],
    deck: ['planWork', 'planStudyYou', 'planShop', 'planTalk', 'planTakeYou', 'planStudy'],
  },
}
const verbs = {
  tomar: [undefined, '乘坐'],
  trabajar: ['verbs-18', '工作'],
  estudiar: ['verbs-19', '学习'],
  hablar: ['verbs-09', '交谈'],
  comprar: ['verbs-21', '买'],
} as const
export type Verb = keyof typeof verbs
export const endings: Record<Skill, string> = {
  habit: 'o',
  pastYo: 'é',
  pastShe: 'ó',
  pastTu: 'aste',
  planYo: 'voy',
  planTu: 'vas',
  planShe: 'va',
}
export function conjugate(verb: Verb, skill: Skill) {
  return skill.startsWith('plan') ? endings[skill] + ' a ' + verb : verb.slice(0, -2) + endings[skill]
}
export const transformations: Record<string, [string, string]> = {
  hours: ['Normalmente yo trabajo dos horas en casa.', '把平时的习惯改成昨天做完的事。'],
  ticket: ['Ayer yo compré un billete de tren.', '昨天买票的人换成安娜，动词怎么变？'],
  homeYou: ['¿Ana trabajó en casa ayer?', '改成直接问对方，用 tú。'],
  study: ['Normalmente yo estudio media hora en el tren.', '把平时改成昨天。'],
  callYou: ['¿Con quién habló Luis anoche?', '把问题改为直接问对方，用 tú。'],
  shop: ['El sábado yo trabajé en la tienda hasta las seis.', '把主语换成路易斯。'],
  planTalk: ['Esta noche tú vas a hablar con mis padres.', '今天晚上改成由我来和父母聊。'],
  planShop: ['Yo voy a comprar un regalo para mi padre.', '换成玛尔塔给自己的爸爸买礼物。'],
}

export interface Question {
  id: string
  verb: Verb
  meaning: string
  skill: Skill
  line: string
  zh: string
  answer: string
  lemmaId?: string
  formId?: string
  plan: boolean
}
function question(id: string, skill: Skill, verb: Verb, line: string, zh: string): Question {
  const [lemmaId, meaning] = verbs[verb]
  const plan = skill.startsWith('plan')
  const person = skill.endsWith('She') ? 3 : skill.endsWith('Tu') ? 2 : 1
  const base = plan ? 'verbs-05' : lemmaId
  const tense = plan || skill === 'habit' ? 'present' : 'preterite'
  return {
    id,
    skill,
    verb,
    meaning,
    line,
    zh,
    answer: conjugate(verb, skill),
    lemmaId,
    plan,
    formId: base && ['es', 'form', base, tense, person].join(':'),
  }
}

const bank = [
  question('train', 'pastYo', 'tomar', 'Ayer yo _ el tren a Pekín.', '昨天，我坐火车去了北京。'),
  question('office', 'habit', 'trabajar', 'Normalmente yo _ en un banco.', '平时，我在一家银行工作。'),
  question('hours', 'pastYo', 'trabajar', 'Ayer yo _ dos horas en casa.', '昨天，我在家工作了两小时。'),
  question('night', 'habit', 'estudiar', 'Yo _ un poco de español cada noche.', '我每晚都学一点西语。'),
  question('bread', 'pastYo', 'comprar', 'Ayer yo _ pan para la cena.', '昨天，我买了些晚餐吃的面包。'),
  question('study', 'pastYo', 'estudiar', 'Ayer yo _ media hora en el tren.', '昨天，我在火车上学习了半小时。'),
  question(
    'chat',
    'habit',
    'hablar',
    'Yo _ con mi madre todos los domingos.',
    '每个星期天，我都会和妈妈聊天。',
  ),
  question('market', 'habit', 'comprar', 'Los sábados yo _ fruta en el mercado.', '星期六我一般在市场买水果。'),
  question('bus', 'pastYo', 'tomar', 'Ayer yo _ el autobús de las ocho.', '昨天，我坐了八点的公交车。'),
  question(
    'lesson',
    'pastYo',
    'hablar',
    'Ayer yo _ con mi profesora al salir de clase.',
    '昨天下课时，我和老师聊了聊。',
  ),
  question('ticket', 'pastShe', 'comprar', 'Ayer Ana _ un billete de tren.', '昨天，安娜买了一张火车票。'),
  question('callYou', 'pastTu', 'hablar', '¿Con quién _ tú anoche?', '你昨晚和谁聊了天？'),
  question('talk', 'pastYo', 'hablar', 'El lunes yo _ con el médico.', '周一我跟医生谈过了。'),
  question(
    'ana',
    'pastShe',
    'estudiar',
    'Anoche Ana _ una hora en la biblioteca.',
    '昨晚，安娜在图书馆学了一个小时。',
  ),
  question('homeYou', 'pastTu', 'trabajar', '¿Tú _ en casa ayer?', '你昨天在家工作了吗？'),
  question(
    'shop',
    'pastShe',
    'trabajar',
    'El sábado Luis _ en la tienda hasta las seis.',
    '星期六，路易斯在店里工作到六点。',
  ),
  question('bag', 'pastTu', 'comprar', '¿Dónde _ tú esa mochila ayer?', '你昨天在哪里买的那个双肩包？'),
  question('classYou', 'pastTu', 'estudiar', '¿Cuántas horas _ tú anoche?', '你昨晚学了几个小时？'),
  question('doctor', 'pastShe', 'hablar', 'Ayer mi hermana _ con la directora.', '昨天，我姐姐和校长谈过了。'),
  question('planWork', 'planYo', 'trabajar', 'Mañana yo _ en la oficina.', '明天，我打算在办公室工作。'),
  question('planStudyYou', 'planTu', 'estudiar', '¿Tú _ esta tarde?', '你今天下午打算学习吗？'),
  question(
    'planShop',
    'planShe',
    'comprar',
    'Marta _ un regalo para su padre.',
    '玛尔塔打算给爸爸买一件礼物。',
  ),
  question('planTalk', 'planYo', 'hablar', 'Esta noche yo _ con mis padres.', '今晚，我打算和父母聊聊。'),
  question('planTakeYou', 'planTu', 'tomar', '¿Qué tren _ tú mañana?', '明天你打算乘哪趟火车？'),
  question(
    'planStudy',
    'planShe',
    'estudiar',
    'Mi hermano _ en Madrid el año que viene.',
    '我弟弟明年打算在马德里读书。',
  ),
  question('planBread', 'planYo', 'comprar', 'Yo _ algo para desayunar.', '我打算买点早餐吃。'),
  question('planCall', 'planTu', 'hablar', '¿Cuándo _ tú con Ana?', '你打算什么时候和安娜谈谈？'),
  question('planHome', 'planShe', 'trabajar', 'El viernes Pablo _ desde casa.', '周五，巴勃罗打算在家办公。'),
  question(
    'planLibrary',
    'planYo',
    'estudiar',
    'Mañana yo _ con mis amigos.',
    '明天，我打算和朋友们一起学习。',
  ),
  question('planOffice', 'planTu', 'trabajar', '¿Dónde _ tú este verano?', '这个夏天你打算在哪里工作？'),
  question(
    'planTrain',
    'planShe',
    'tomar',
    'Eva _ el tren de vuelta el domingo.',
    '伊娃打算星期天坐火车回来。',
  ),
]
export const questions: Record<string, Question> = Object.fromEntries(bank.map((q) => [q.id, q]))
