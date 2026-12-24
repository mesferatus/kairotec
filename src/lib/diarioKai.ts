/*
 * O que a Kai escreve no Diário (views/Diario.tsx): um parágrafo curtinho sobre cada dia, com as palavras dela
 * (o que você concluiu, foco, humor, compromissos e hábitos). É calculado na hora, nada fica guardado.
 */
import type { Data } from './types'
import { eventsOn } from './recur'

/** Escolha estável de frase (mesmo dia → mesma frase). */
const pega = <T,>(l: T[], semente: string) => { let h = 0; for (const c of semente) h = (h * 31 + c.charCodeAt(0)) >>> 0; return l[h % l.length] }
const lista = (xs: string[]) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`

export function entradaDoDia(d: Data, dia: string): string | null {
  const feitas = d.tasks.filter(t => t.doneAt?.slice(0, 10) === dia)
  const focoMin = Math.round(d.tasks.reduce((s, t) => s + (t.timeLog ?? []).filter(l => l.start.slice(0, 10) === dia).reduce((x, l) => x + (Date.parse(l.end) - Date.parse(l.start)) / 6e4, 0), 0))
  const humor = (d.diario ?? []).find(x => x.date === dia)
  const evs = eventsOn(d.events, dia).filter(e => !e.excecoes?.includes(dia))
  const habs = (d.habitos ?? []).filter(h => h.days.includes(dia))
  if (!feitas.length && focoMin < 5 && !humor && !habs.length) return null
  const f: string[] = []
  if (feitas.length) {
    const nomes = feitas.slice(0, 3).map(t => `“${t.title}”`)
    f.push(feitas.length === 1 ? pega([`Hoje você concluiu ${nomes[0]}.`, `Riscamos ${nomes[0]} da lista!`], dia)
      : pega([`Que dia! ${feitas.length} tarefas concluídas, entre elas ${lista(nomes)}.`, `Você fechou ${feitas.length} tarefas (${lista(nomes)}${feitas.length > 3 ? '…' : ''}).`], dia))
    const noPrazo = feitas.filter(t => t.due && t.due >= dia).length
    if (feitas.length >= 3 && noPrazo === feitas.length) f.push('Tudo no prazo, fiquei orgulhosa. ✨')
  } else f.push(pega(['Dia mais calmo nas tarefas.', 'Hoje não riscamos nada, e tudo bem.'], dia))
  if (focoMin >= 5) f.push(focoMin >= 60 ? `Foram ${Math.floor(focoMin / 60)}h${focoMin % 60 ? String(focoMin % 60).padStart(2, '0') : ''} de foco no cronômetro.` : `Teve ${focoMin} min de foco concentrado.`)
  if (evs.length) f.push(evs.length === 1 ? `Na agenda: ${evs[0].title}.` : `${evs.length} compromissos na agenda.`)
  if (habs.length) f.push(`Hábitos em dia: ${lista(habs.map(h => `${h.icon} ${h.name}`))}.`)
  if (humor) f.push(['', 'Você disse que o dia foi difícil. Amanhã é outro dia, tô aqui. 💛', 'O humor não estava dos melhores, então pega leve.', 'Um dia ok.', 'Você estava de bom humor!', 'Dia ótimo, segundo você! 🌟'][humor.mood] + (humor.text ? ` Você anotou: “${humor.text.slice(0, 140)}”.` : ''))
  return f.filter(Boolean).join(' ')
}
