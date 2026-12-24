/** Níveis da Kai: ela evolui com o uso, e cada nível dá um acessório (desenhado em components/KaiNiveis.tsx). */
export const KAI_LEVELS = [
  { xp: 0, name: 'Kai bebê', item: 'nada', icone: '🐣' },
  { xp: 15, name: 'Kai curiosa', item: 'lacinho', icone: '🎀' },
  { xp: 45, name: 'Kai ajudante', item: 'cachecol', icone: '🧣' },
  { xp: 100, name: 'Kai sabichona', item: 'óculos', icone: '👓' },
  { xp: 200, name: 'Kai estrela', item: 'coroa de estrelas', icone: '🌟' },
  { xp: 400, name: 'Kai lendária', item: 'capa de lua', icone: '🌙' },
  { xp: 650, name: 'Kai cintilante', item: 'broche de estrela', icone: '⭐' },
  { xp: 950, name: 'Kai sonhadora', item: 'bochechas de estrelinha', icone: '😊' },
  { xp: 1300, name: 'Kai alada', item: 'asinhas de luz', icone: '🪽' },
  { xp: 1700, name: 'Kai campeã', item: 'medalha de ouro', icone: '🏅' },
  { xp: 2200, name: 'Kai encantada', item: 'varinha mágica', icone: '🪄' },
  { xp: 2800, name: 'Kai lunar', item: 'diadema de lua', icone: '🌛' },
  { xp: 3500, name: 'Kai cometa', item: 'cometa de estimação', icone: '☄️' },
  { xp: 4300, name: 'Kai planetária', item: 'anel de planeta', icone: '🪐' },
  { xp: 5200, name: 'Kai galáctica', item: 'planetinhas em órbita', icone: '🌌' },
  { xp: 6200, name: 'Kai infinita', item: 'aura dourada', icone: '♾️' },
]
export const kaiLevel = (xp = 0) => {
  let i = 0; while (i + 1 < KAI_LEVELS.length && xp >= KAI_LEVELS[i + 1].xp) i++
  const next = KAI_LEVELS[i + 1]
  return { n: i + 1, ...KAI_LEVELS[i], next, pct: next ? Math.round(((xp - KAI_LEVELS[i].xp) / (next.xp - KAI_LEVELS[i].xp)) * 100) : 100 }
}

/*
 * Partes do corpo que cada roupinha ocupa: o acessório de nível do mesmo lugar sai enquanto ela
 * está vestida (senão os óculos do nível 4 apareciam por cima do tapa-olho, a coroa por cima do chapéu…).
 */
const CABECA = new Set(['festa', 'coroa', 'natal', 'anonovo', 'halloween', 'junina', 'pascoa', 'chef', 'mago', 'boina', 'astronauta', 'flor',
  'pirata', 'cowboy', 'detetive', 'sereia', 'fada', 'ninja', 'viking', 'abelha', 'dino', 'sapo', 'formatura', 'medica', 'anjo', 'unicornio', 'torcida', 'chuva', 'gatinho', 'panda'])
const ROSTO = new Set(['oculos', 'carnaval', 'pirata', 'ninja', 'gamer', 'heroina', 'panda', 'dino', 'sapo', 'chuva'])
const PESCOCO = new Set(['gravata', 'natal', 'cowboy', 'abelha', 'gatinho', 'medica', 'heroina', 'torcida', 'ninja', 'dino', 'sapo', 'chuva', 'panda'])
const COSTAS = new Set(['sereia', 'fada', 'abelha', 'anjo', 'heroina'])
/** Quais lugares estão livres para os acessórios de nível com esta roupinha. */
export const lugaresLivres = (roupa?: string) => ({ cabeca: !CABECA.has(roupa ?? ''), rosto: !ROSTO.has(roupa ?? ''), pescoco: !PESCOCO.has(roupa ?? ''), costas: !COSTAS.has(roupa ?? '') })
/** Chapéus e capuzes escondem a antena (senão a estrelinha aparece por trás deles). */
export const cobreAntena = (roupa?: string) => !!roupa && CABECA.has(roupa) && roupa !== 'flor' && roupa !== 'astronauta'
