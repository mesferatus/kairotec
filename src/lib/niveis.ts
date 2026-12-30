/** Níveis da Kai: ela evolui com o uso, e cada nível dá um acessório (desenhado em components/KaiNiveis.tsx). */
export const KAI_LEVELS = [
  { id: '', xp: 0, name: 'Kai bebê', item: 'nada', icone: '🐣' },
  { id: 'lacinho', xp: 15, name: 'Kai curiosa', item: 'lacinho', icone: '🎀' },
  { id: 'cachecol', xp: 45, name: 'Kai ajudante', item: 'cachecol', icone: '🧣' },
  { id: 'oculos', xp: 100, name: 'Kai sabichona', item: 'óculos', icone: '👓' },
  { id: 'coroa', xp: 200, name: 'Kai estrela', item: 'coroa de estrelas', icone: '🌟' },
  { id: 'capa', xp: 400, name: 'Kai lendária', item: 'capa de lua', icone: '🌙' },
  { id: 'broche', xp: 650, name: 'Kai cintilante', item: 'broche de estrela', icone: '⭐' },
  { id: 'bochechas', xp: 950, name: 'Kai sonhadora', item: 'bochechas de estrelinha', icone: '😊' },
  { id: 'asas', xp: 1300, name: 'Kai alada', item: 'asinhas de luz', icone: '🪽' },
  { id: 'medalha', xp: 1700, name: 'Kai campeã', item: 'medalha de ouro', icone: '🏅' },
  { id: 'varinha', xp: 2200, name: 'Kai encantada', item: 'varinha mágica', icone: '🪄' },
  { id: 'diadema', xp: 2800, name: 'Kai lunar', item: 'diadema de lua', icone: '🌛' },
  { id: 'cometa', xp: 3500, name: 'Kai cometa', item: 'cometa de estimação', icone: '☄️' },
  { id: 'anel', xp: 4300, name: 'Kai planetária', item: 'anel de planeta', icone: '🪐' },
  { id: 'planetas', xp: 5200, name: 'Kai galáctica', item: 'planetinhas em órbita', icone: '🌌' },
  { id: 'aura', xp: 6200, name: 'Kai infinita', item: 'aura dourada', icone: '♾️' },
  { id: 'gema', xp: 7300, name: 'Kai vidente', item: 'gema na testa', icone: '💎' },
  { id: 'borboletas', xp: 8500, name: 'Kai feiticeira', item: 'borboletas de luz', icone: '🦋' },
  { id: 'luas', xp: 9800, name: 'Kai mística', item: 'arco das luas', icone: '🌗' },
  { id: 'circulo', xp: 11200, name: 'Kai eterna', item: 'círculo mágico', icone: '🔯' },
]
export const kaiLevel = (xp = 0) => {
  let i = 0; while (i + 1 < KAI_LEVELS.length && xp >= KAI_LEVELS[i + 1].xp) i++
  const next = KAI_LEVELS[i + 1]
  return { n: i + 1, ...KAI_LEVELS[i], next, pct: next ? Math.round(((xp - KAI_LEVELS[i].xp) / (next.xp - KAI_LEVELS[i].xp)) * 100) : 100 }
}

/** Acessório que dá lugar a outro mais novo no mesmo ponto; volta se o mais novo for desligado. */
export const TROCADO_POR: Record<string, string> = { lacinho: 'coroa', capa: 'asas', broche: 'medalha' }
/** Acessórios ligados: os do nível (entram sozinhos) menos os desligados, mais os que você pôs antes da hora. */
export const itensLigados = (lv: number, desligados: string[] = [], postos: string[] = []) =>
  new Set(KAI_LEVELS.slice(1).filter((l, i) => postos.includes(l.id) || i + 1 < lv && !desligados.includes(l.id)).map(l => l.id))
/** Acessórios à mostra: os ligados, menos os trocados por um mais novo. */
export function itensVisiveis(lv: number, desligados: string[] = [], postos: string[] = []) {
  const ligados = itensLigados(lv, desligados, postos)
  return new Set([...ligados].filter(id => !ligados.has(TROCADO_POR[id])))
}

/*
 * Partes do corpo que cada roupinha ocupa: o acessório de nível do mesmo lugar sai enquanto ela
 * está vestida (senão os óculos do nível 4 apareciam por cima do tapa-olho, a coroa por cima do chapéu…).
 */
const CABECA = new Set(['festa', 'coroa', 'natal', 'anonovo', 'halloween', 'junina', 'pascoa', 'chef', 'mago', 'boina', 'astronauta', 'flor',
  'pirata', 'cowboy', 'detetive', 'sereia', 'fada', 'ninja', 'viking', 'abelha', 'dino', 'sapo', 'formatura', 'medica', 'anjo', 'unicornio', 'torcida', 'chuva', 'gatinho', 'panda',
  'cartomante', 'cristais', 'eclipse', 'oraculo', 'fenix', 'dragao', 'cogumelo', 'zodiaco', 'kitsune', 'fantasma', 'alquimista', 'mariposa'])
const ROSTO = new Set(['oculos', 'carnaval', 'pirata', 'ninja', 'gamer', 'heroina', 'panda', 'dino', 'sapo', 'chuva'])
const PESCOCO = new Set(['gravata', 'natal', 'cowboy', 'abelha', 'gatinho', 'medica', 'heroina', 'torcida', 'ninja', 'dino', 'sapo', 'chuva', 'panda', 'fantasma'])
const COSTAS = new Set(['sereia', 'fada', 'abelha', 'anjo', 'heroina', 'eclipse', 'fenix', 'dragao', 'zodiaco', 'kitsune', 'mariposa'])
/** Quais lugares estão livres para os acessórios de nível com esta roupinha. */
export const lugaresLivres = (roupa?: string) => ({ cabeca: !CABECA.has(roupa ?? ''), rosto: !ROSTO.has(roupa ?? ''), pescoco: !PESCOCO.has(roupa ?? ''), costas: !COSTAS.has(roupa ?? '') })
/**
 * A roupa que você escolheu vence o enfeite do tema quando os dois disputam o mesmo lugar
 * (orelhinhas de gato com a rodela do tema Limão, óculos com o visor do Neon…).
 */
export const roupaVenceTema = (tema: string, roupa?: string) => !!roupa && (cobreAntena(roupa) || roupa === 'astronauta' || ROSTO.has(roupa) && (tema === 'neon' || tema === 'petroleo'))
/** Chapéus e capuzes escondem a antena (senão a estrelinha aparece por trás deles). */
export const cobreAntena = (roupa?: string) => !!roupa && CABECA.has(roupa) && roupa !== 'flor' && roupa !== 'astronauta'
