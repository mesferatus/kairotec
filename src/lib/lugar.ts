// Lembrete por lugar: "me lembra de X quando chegar na empresa".
// Funciona com o app aberto ou em segundo plano recente (o navegador/WebView só dá a posição assim);
// com o app totalmente fechado, o Android não acorda a página — ela confere de novo ao abrir.
export interface Lugar { id: string; nome: string; lat: number; lon: number; raio: number }

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** distância em metros entre dois pontos (fórmula de haversine) */
export function distanciaM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371e3, rad = (x: number) => x * Math.PI / 180
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** "… quando eu chegar na empresa" → o lugar salvo com esse nome, e o texto sem esse trecho */
export function lugarNoTexto(texto: string, lugares: Lugar[] = []): { lugar?: Lugar; resto: string } {
  const m = texto.match(/\s*\b(?:quando|assim que|ao)\s+(?:eu\s+)?cheg\w*\s+(?:n[ao]s?|em|a|ao|à)?\s*(.+?)\s*$/i)
  if (!m) return { resto: texto }
  const alvo = norm(m[1])
  const lugar = lugares.find(l => norm(l.nome) === alvo) ?? lugares.find(l => alvo.includes(norm(l.nome)) || norm(l.nome).includes(alvo))
  return lugar ? { lugar, resto: texto.slice(0, m.index).trim() } : { resto: texto }
}

/** lembretes de lugar que valem para esta posição */
export const lembretesNoLugar = <T extends { lugar?: string; done?: boolean }>(lembretes: T[], lugares: Lugar[], pos: { lat: number; lon: number }) =>
  lembretes.filter(l => !l.done && l.lugar && (() => { const g = lugares.find(x => x.id === l.lugar); return !!g && distanciaM(g, pos) <= g.raio })())

export const LONGE = '2999-01-01T00:00:00.000Z'
