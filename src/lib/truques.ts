/*
 * Truques mágicos da Kai. O desenho de cada um fica em components/KaiMagia.tsx e o movimento em Kai.tsx (doAct).
 * Aparecem na tela da Kai, pela conversa ("faz um truque") e sozinhos de vez em quando.
 */
export const TRUQUES = [
  { id: 'levita', nome: 'Levitar', icone: '🧘', pede: /\blevit\w*|\bmedita\b/ },
  { id: 'feitico', nome: 'Círculo mágico', icone: '🪄', pede: /\bfeitico\b|\bcirculo magico\b|\bencantamento\b/ },
  { id: 'teleporta', nome: 'Teletransporte', icone: '🌀', pede: /\btele(?:transport|port)\w*/ },
  { id: 'bola', nome: 'Bola de cristal', icone: '🔮', pede: /\bbola de cristal\b/ },
  { id: 'cartas', nome: 'Abrir as cartas', icone: '🃏', pede: /\b(?:abre|tira|le|joga) as cartas(?: kai)?$/ },
  { id: 'vassoura', nome: 'Voar de vassoura', icone: '🧹', pede: /\bvassoura\b/ },
  { id: 'some', nome: 'Virar fantasma', icone: '👻', pede: /\bvira(?:r)? (?:um )?fantasma\b/ },
  { id: 'pocao', nome: 'Beber poção', icone: '🧪', pede: /\bpocao\b/ },
  { id: 'borboletas', nome: 'Borboletas', icone: '🦋', pede: /\bchama as borboletas\b/ },
  { id: 'desejo', nome: 'Estrela cadente', icone: '🌠', pede: /\b(?:estrela cadente|faz um (?:desejo|pedido)(?: kai)?$)/ },
  { id: 'gemeas', nome: 'Virar três', icone: '👯', pede: /\bvira(?:r)? tres\b|\bse (?:multiplica|divide)\b/ },
  { id: 'renasce', nome: 'Renascer do fogo', icone: '🔥', pede: /\brenasc\w*/ },
  // estes usam o símbolo do tema (lib/ornatos.ts): chovem morangos no Morango, conchas no Oceano…
  { id: 'chuvinha', nome: 'Chuva mágica', icone: '🎐', pede: /\bchuva magica\b/ },
  { id: 'malabares', nome: 'Malabares', icone: '🤹', pede: /\bmalabar\w*/ },
  { id: 'bolha', nome: 'Bolha gigante', icone: '🫧', pede: /\bbolha(?: gigante| de sabao)\b/ },
  { id: 'orbita', nome: 'Virar planeta', icone: '🪐', pede: /\bvira(?:r)? (?:um )?planeta\b/ },
  { id: 'raio', nome: 'Chamar o raio', icone: '⚡', pede: /\bchama o raio\b/ },
  { id: 'surfe', nome: 'Surfar', icone: '🏄', pede: /^(?:kai )?(?:faz |mostra )?surf[ae]\w*(?: kai)?$/ },
  { id: 'floresce', nome: 'Florescer', icone: '🌷', pede: /\bfloresc\w*/ },
  { id: 'fogos', nome: 'Fogos de artifício', icone: '🎆', pede: /\bfogos(?: de artificio)?(?: kai)?$/ },
  { id: 'arcoiris', nome: 'Arco-íris', icone: '🌈', pede: /\barco[ -]iris(?: kai)?$/ },
  { id: 'aviao', nome: 'Aviãozinho', icone: '✈️', pede: /\bavia(?:ozinho|o de papel)(?: kai)?$/ },
  { id: 'surpresa', nome: 'Caixa surpresa', icone: '🎁', pede: /\bcaixa surpresa(?: kai)?$/ },
  { id: 'equilibra', nome: 'Equilibrista', icone: '🎪', pede: /^(?:kai )?(?:faz |mostra )?(?:se )?equilibr\w*(?: kai)?$/ },
] as const
export type Truque = (typeof TRUQUES)[number]['id']
const IDS = new Set<string>(TRUQUES.map(t => t.id))
export const ehTruque = (x?: string): x is Truque => !!x && IDS.has(x)

/** "faz um truque", "Kai, voa de vassoura": só frases curtas e pedidas a ela, para não confundir com uma tarefa. */
export function truquePedido(frase: string, sorteio = Math.random): (typeof TRUQUES)[number] | undefined {
  const n = frase.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[!?.,]/g, ' ').replace(/\s+/g, ' ').trim()
  const m = /^(?:kai )?(?:(?:me )?(?:faz|faca|mostra|quero ver|voa|bebe|usa|olha)(?: (?:um|uma|a|o|de|na|seu|sua|outro|outra))* )?(.+?)(?: (?:kai|pra mim|ai|por favor))*$/.exec(n)
  if (!m || n.split(' ').length > 6) return
  const pediu = /^(?:kai )?(?:me )?(?:faz|faca|mostra|quero ver|voa|bebe|usa|olha|levita|medita|vira|abre|tira|le|joga|chama|se |tele|renasc|surf|floresc|equilibr)/.test(n)
  if (!pediu) return
  const certo = TRUQUES.find(t => t.pede.test(n)); if (certo) return certo
  if (/^(?:truque|magica|truque de magica|magia)s?(?: nov[oa])?$/.test(m[1])) return TRUQUES[Math.floor(sorteio() * TRUQUES.length)]
}
