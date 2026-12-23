/*
 * Clima do dia para a Kai reagir (guarda-chuva quando vai chover, óculos no calor).
 * Usa o Open-Meteo (grátis, sem conta). Só vai a posição aproximada (1 casa decimal) do 1º lugar salvo
 * ou de São Paulo; o resultado fica guardado por 3 horas neste aparelho.
 */
import type { Data } from './types'
import { LUGAR_PADRAO } from './sol'

export interface Clima { chuva: number; max: number; min: number; codigo: number; em: number }
const K = 'kairotec:clima'

export function climaGuardado(): Clima | null { try { const c = JSON.parse(localStorage.getItem(K) ?? 'null') as Clima | null; return c && Date.now() - c.em < 3 * 36e5 ? c : null } catch { return null } }

export async function buscarClima(d: Data): Promise<Clima | null> {
  if (d.settings.clima === false || !navigator.onLine) return null
  const ja = climaGuardado(); if (ja) return ja
  const l = d.settings.lugares?.[0] ?? LUGAR_PADRAO, r1 = (x: number) => Math.round(x * 10) / 10
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${r1(l.lat)}&longitude=${r1(l.lon)}&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=1`)
    if (!r.ok) return null
    const j = await r.json() as { daily: { precipitation_probability_max: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; weather_code: number[] } }
    const c: Clima = { chuva: j.daily.precipitation_probability_max[0] ?? 0, max: Math.round(j.daily.temperature_2m_max[0]), min: Math.round(j.daily.temperature_2m_min[0]), codigo: j.daily.weather_code[0] ?? 0, em: Date.now() }
    localStorage.setItem(K, JSON.stringify(c)); return c
  } catch { return null }
}

/** O acessório que a Kai usa e a frase dela sobre o tempo. */
export function reacaoClima(c: Clima | null): { icone: string; frase: string } | null {
  if (!c) return null
  if (c.chuva >= 60 || (c.codigo >= 61 && c.codigo <= 99)) return { icone: '☂️', frase: `Leva guarda-chuva: ${c.chuva}% de chance de chuva hoje.` }
  if (c.max >= 31) return { icone: '🕶️', frase: `Dia quente (até ${c.max}°). Bebe bastante água!` }
  if (c.min <= 12) return { icone: '🧣', frase: `Tá frio hoje (mínima de ${c.min}°). Leva um casaco.` }
  return null
}
