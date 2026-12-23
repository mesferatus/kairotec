/** Amigos da Kai que aparecem sozinhos em datas especiais. */
export type Amigo = { icone: string; nome: string }

/** Domingo de Páscoa (algoritmo de Meeus). */
export function pascoa(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(y, mes - 1, dia)
}

export function amigoDoDia(d: Date, aniversario?: string): Amigo | undefined {
  const md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (aniversario && md === aniversario) return { icone: '🎂', nome: 'Bolo de aniversário' }
  if (md >= '12-20' && md <= '12-26') return { icone: '🦌', nome: 'Rena de Natal' }
  if (md === '12-31' || md === '01-01') return { icone: '🎆', nome: 'Fogos de Ano-Novo' }
  if (md === '10-31') return { icone: '🦇', nome: 'Morceguinho de Halloween' }
  if (md === '06-12') return { icone: '💘', nome: 'Cupido do Dia dos Namorados' }
  if (md >= '06-13' && md <= '06-29' && d.getDay() >= 5) return { icone: '🌽', nome: 'Milho da festa junina' }
  const p = pascoa(d.getFullYear()), dias = Math.round((d.getTime() - p.getTime()) / 864e5)
  if (dias >= -3 && dias <= 0) return { icone: '🐰', nome: 'Coelhinho da Páscoa' }
  const carnaval = new Date(p.getTime() - 47 * 864e5), dc = Math.round((d.getTime() - carnaval.getTime()) / 864e5)
  if (dc >= -3 && dc <= 0) return { icone: '🎭', nome: 'Máscara de Carnaval' }
  return undefined
}
