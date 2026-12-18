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
export const feriado = (ds: string): string | undefined => feriadosDoAno(+ds.slice(0, 4))[ds]
