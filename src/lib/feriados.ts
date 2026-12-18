/** Feriados nacionais do Brasil (fixos + os que dependem da Páscoa), para o calendário e a Kai. */
const pascoa = (y: number) => {
  // algoritmo de Meeus/Jones/Butcher
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(y, mes - 1, dia)
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const mais = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

const cache = new Map<number, Record<string, string>>()
export function feriadosDoAno(y: number): Record<string, string> {
  if (cache.has(y)) return cache.get(y)!
  const p = pascoa(y)
  const f: Record<string, string> = {
    [`${y}-01-01`]: 'Confraternização Universal', [`${y}-04-21`]: 'Tiradentes', [`${y}-05-01`]: 'Dia do Trabalho', [`${y}-09-07`]: 'Independência',
    [`${y}-10-12`]: 'Nossa Senhora Aparecida', [`${y}-11-02`]: 'Finados', [`${y}-11-15`]: 'Proclamação da República', [`${y}-11-20`]: 'Consciência Negra', [`${y}-12-25`]: 'Natal',
    [iso(mais(p, -48))]: 'Carnaval (ponto facultativo)', [iso(mais(p, -47))]: 'Carnaval (ponto facultativo)', [iso(mais(p, -2))]: 'Sexta-feira Santa', [iso(mais(p, 60))]: 'Corpus Christi (ponto facultativo)',
  }
  cache.set(y, f); return f
}
/** Feriados nacionais da Alemanha (para quem trabalha com a matriz). */
const cacheDE = new Map<number, Record<string, string>>()
export function feriadosAlemanha(y: number): Record<string, string> {
  if (cacheDE.has(y)) return cacheDE.get(y)!
  const p = pascoa(y)
  const f: Record<string, string> = {
    [`${y}-01-01`]: 'Neujahr', [iso(mais(p, -2))]: 'Karfreitag', [iso(mais(p, 1))]: 'Ostermontag', [`${y}-05-01`]: 'Tag der Arbeit',
    [iso(mais(p, 39))]: 'Christi Himmelfahrt', [iso(mais(p, 50))]: 'Pfingstmontag', [`${y}-10-03`]: 'Tag der Deutschen Einheit',
    [`${y}-12-25`]: '1. Weihnachtstag', [`${y}-12-26`]: '2. Weihnachtstag',
  }
  cacheDE.set(y, f); return f
}
let comAlemanha = false
/** Liga os feriados da Alemanha no calendário (Ajustes → Lembretes e calendário). */
export const mostrarFeriadosAlemanha = (on: boolean) => { comAlemanha = on }

/** Nome do feriado do dia (Brasil e, se ligado, Alemanha com 🇩🇪). */
export function feriado(ds: string): string | undefined {
  const y = +ds.slice(0, 4), br = feriadosDoAno(y)[ds], de = comAlemanha ? feriadosAlemanha(y)[ds] : undefined
  return [br, de && `🇩🇪 ${de}`].filter(Boolean).join(' · ') || undefined
}
/** Só o feriado do Brasil (para a Kai falar do dia). */
export const feriadoBrasil = (ds: string): string | undefined => feriadosDoAno(+ds.slice(0, 4))[ds]
