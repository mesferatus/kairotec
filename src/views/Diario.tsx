import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { Btn, Empty, Page } from '../components/ui'
import { Ic } from '../components/Ic'
import { Markdown } from '../components/Markdown'
import { comIcones } from '../lib/comIcones'
import { iso, monthGrid, MONTHS, parse, WD } from '../lib/date'
import { fold } from '../lib/busca'
import { entradaDoDia } from '../lib/diarioKai'
import { escritoDoDia, paginasDoDia } from '../lib/diario'
import { pegarDia, requestNote } from '../lib/nav'
import { play } from '../lib/sound'
import type { Data, DiaDiario } from '../lib/types'

const HUMOR = [['😣', 'Péssimo'], ['😕', 'Ruim'], ['😐', 'Ok'], ['🙂', 'Bem'], ['🤩', 'Ótimo']] as const
/** uma pergunta diferente a cada dia, para quem não sabe por onde começar */
const PERGUNTAS = ['O que te fez sorrir hoje?', 'Qual foi a coisa mais difícil do dia, e como você lidou?', 'Por quem você tem gratidão hoje?', 'O que você faria diferente hoje?', 'Qual pequena vitória merece ser lembrada?', 'O que te deu energia? E o que te cansou?', 'Que conversa ficou na sua cabeça?', 'O que você aprendeu com um erro recente?', 'Do que você precisa mais nesta semana?', 'O que você adiou e poderia resolver em 5 minutos?', 'Que elogio você recebeu (ou deu)?', 'Se o dia tivesse um título, qual seria?', 'O que você quer lembrar daqui a um ano?', 'Onde você gastou mais tempo do que queria?', 'Do que você sentiu orgulho?', 'Qual foi o melhor momento do dia?', 'O que você pode tirar da lista sem culpa?', 'Quem te ajudou hoje?', 'O que te preocupa e está fora do seu controle?', 'Que hábito você quer cuidar amanhã?', 'O que te surpreendeu hoje?']
const perguntaDe = (dia: string) => PERGUNTAS[Math.floor(Date.parse(dia) / 864e5) % PERGUNTAS.length]
const porExtenso = (dia: string, ano = false) => { const s = parse(dia).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', ...(ano ? { year: 'numeric' as const } : {}) }); return s[0].toUpperCase() + s.slice(1).replace('-feira', '') }
const mesDe = (dia: string) => { const d = parse(dia); return { a: d.getFullYear(), m: d.getMonth() } }

interface Dia { dia: string; x?: DiaDiario; humor?: NonNullable<Data['diario']>[number]; kai: string | null; paginas: Data['notes'] }
function lerDia(d: Data, dia: string): Dia {
  const x = d.diarioDias?.find(y => y.id === dia)
  return { dia, x, humor: d.diario?.find(y => y.date === dia), kai: d.settings.diarioKai === false ? null : entradaDoDia(d, dia) ?? x?.kai ?? null, paginas: paginasDoDia(d, dia) }
}
const temAlgo = (o: Dia) => !!(o.kai || o.humor || o.paginas.length || (o.x && escritoDoDia(o.x)))
/** todos os dias que podem ter algo escrito (para a busca) */
const diasComAlgo = (d: Data) => [...new Set([...(d.diarioDias ?? []).map(x => x.id), ...(d.diario ?? []).map(x => x.date), ...(d.habitos ?? []).flatMap(h => h.days), ...d.tasks.flatMap(t => [t.doneAt?.slice(0, 10) ?? '', ...(t.timeLog ?? []).map(l => l.start.slice(0, 10))])])].filter(Boolean).sort().reverse()

/** Diário: todos os dias numa tela só, com o calendário do mês, o que a Kai escreveu, o humor e o que você anotou. */
export default function Diario() {
  const { data } = useStore()
  const hoje = iso(new Date())
  const [alvo, setAlvo] = useState<string | undefined>(() => pegarDia())
  const [mes, setMes] = useState(() => mesDe(alvo ?? hoje))
  const [q, setQ] = useState(''), dq = useDeferredValue(q.trim())
  const atual = mesDe(hoje), noAtual = mes.a === atual.a && mes.m === atual.m
  const irPara = (dia: string) => { setQ(''); setMes(mesDe(dia)); setAlvo(dia) }
  useEffect(() => { const h = () => { const d = pegarDia(); if (d) irPara(d) }; window.addEventListener('kairotec:abrir-dia', h); return () => window.removeEventListener('kairotec:abrir-dia', h) }, [])
  useEffect(() => { if (!alvo) return; const t = setTimeout(() => document.getElementById('dia-' + alvo)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80); return () => clearTimeout(t) }, [alvo])

  const doMes = useMemo(() => {
    const m = new Map<string, Dia>()
    for (let k = 1; k <= 31; k++) { const dt = new Date(mes.a, mes.m, k), dia = iso(dt); if (dt.getMonth() !== mes.m || dia > hoje) break; m.set(dia, lerDia(data, dia)) }
    return m
  }, [data, mes, hoje])
  const achados = useMemo(() => {
    if (!dq) return null
    const ws = fold(dq).split(/\s+/)
    return diasComAlgo(data).map(dia => lerDia(data, dia)).filter(o => { const t = fold([porExtenso(o.dia, true), o.kai, o.humor?.text, o.x && escritoDoDia(o.x)].filter(Boolean).join(' ')); return ws.every(w => t.includes(w)) }).slice(0, 60)
  }, [data, dq])
  const lista = achados ?? [...doMes.values()].filter(o => temAlgo(o) || o.dia === hoje || o.dia === alvo).reverse()
  const escritos = [...doMes.values()].filter(temAlgo), humores = escritos.flatMap(o => o.humor ? [o.humor.mood] : [])
  const muda = (n: number) => { const d = new Date(mes.a, mes.m + n, 1); setQ(''); setAlvo(undefined); setMes({ a: d.getFullYear(), m: d.getMonth() }) }
  const ws = data.settings.weekStart ?? 1, grade = monthGrid(mes.a, mes.m, ws)

  return <Page>
    <div className="head"><div><h1>Diário</h1><p>Todos os seus dias num lugar só</p></div></div>
    <div className="di">
      <aside className="card di-lado">
        <div className="di-mes"><button className="btn ghost icon sm" aria-label="Mês anterior" onClick={() => muda(-1)}><Ic n="chevron-left" /></button>
          <b aria-live="polite">{MONTHS[mes.m]} {mes.a}</b>
          <button className="btn ghost icon sm" aria-label="Próximo mês" disabled={noAtual} onClick={() => muda(1)}><Ic n="chevron-right" /></button></div>
        <div className="di-cal">{Array.from({ length: 7 }, (_, i) => <small key={i}>{WD[(i + ws) % 7]}</small>)}
          {grade.slice(0, grade[35].getMonth() === mes.m ? 42 : 35).map(d => { const dia = iso(d), o = doMes.get(dia); if (d.getMonth() !== mes.m) return <span key={dia} />
            const cheio = !!o && temAlgo(o)
            return <button key={dia} className={`di-d ${cheio ? 'cheio' : ''} ${dia === hoje ? 'hoje' : ''} ${dia === alvo ? 'on' : ''}`} disabled={dia > hoje} onClick={() => irPara(dia)}
              aria-label={`${porExtenso(dia)}${o?.humor ? `, humor ${HUMOR[o.humor.mood - 1][1].toLowerCase()}` : ''}${cheio ? ', com registro' : ''}`}>
              {d.getDate()}<i aria-hidden>{o?.humor ? HUMOR[o.humor.mood - 1][0] : cheio ? '•' : ''}</i></button> })}</div>
        <p className="muted di-res">{escritos.length ? `${escritos.length} ${escritos.length === 1 ? 'dia' : 'dias'} com registro${humores.length ? ` · humor médio ${HUMOR[Math.round(humores.reduce((s, x) => s + x, 0) / humores.length) - 1][0]}` : ''}` : 'Nenhum registro neste mês'}</p>
        <input className="input" type="search" placeholder="Buscar no diário…" aria-label="Buscar no diário" value={q} onChange={e => setQ(e.target.value)} />
        {!noAtual && <Btn variant="sm ghost" onClick={() => irPara(hoje)}><Ic n="calendar-days" /> Voltar para hoje</Btn>}
      </aside>
      <div className="di-dias" tabIndex={0} role="region" aria-label="Dias do diário">
        {achados && <p className="muted di-res">{achados.length ? `${achados.length} ${achados.length === 1 ? 'dia encontrado' : 'dias encontrados'}` : `Nada sobre “${dq}” no diário`}</p>}
        {!achados && !lista.length && <Empty icon="note" text="Nenhum dia escrito neste mês. Toque num dia do calendário para escrever." />}
        {lista.map(o => <CartaoDia key={o.dia} o={o} hoje={o.dia === hoje} ano={!!achados} abrir={o.dia === alvo && !temAlgo(o)} />)}
      </div>
    </div>
  </Page>
}

function CartaoDia({ o, hoje, ano, abrir }: { o: Dia; hoje: boolean; ano: boolean; abrir: boolean }) {
  const { data, replaceAll } = useStore()
  const [edita, setEdita] = useState(hoje || abrir)
  const { dia, x, humor } = o
  const meu = [x?.antigo, x?.texto].filter(Boolean).join('\n\n')
  const setHumor = (mood: 1 | 2 | 3 | 4 | 5) => { replaceAll({ ...data, diario: [...(data.diario ?? []).filter(y => y.date !== dia), { ...humor, date: dia, mood }] }); play('pop') }
  return <article className="card di-dia" id={'dia-' + dia}>
    <header><h2>{porExtenso(dia, ano)}</h2>{hoje && <span className="chip">hoje</span>}
      {!edita && humor && <span className="di-humor" role="img" aria-label={`Humor: ${HUMOR[humor.mood - 1][1]}`}>{HUMOR[humor.mood - 1][0]}</span>}
      {!hoje && <button className="btn ghost sm" onClick={() => setEdita(e => !e)}><Ic n={edita ? 'check' : 'pencil'} /> {edita ? 'Pronto' : meu ? 'Editar' : 'Escrever'}</button>}</header>
    {edita && <div className="di-faces" role="group" aria-label="Humor do dia">{HUMOR.map(([e, l], i) => <motion.button key={l} whileTap={{ scale: .85 }} className={humor?.mood === i + 1 ? 'on' : ''} aria-label={l} title={l} aria-pressed={humor?.mood === i + 1} onClick={() => setHumor((i + 1) as 1 | 2 | 3 | 4 | 5)}>{e}</motion.button>)}</div>}
    {o.kai && <div className="di-kai"><small><Ic n="heart" /> Kai</small><p>{comIcones(o.kai)}</p></div>}
    {edita ? <Escrever dia={dia} valor={meu} temAntigo={!!x?.antigo} foco={abrir} /> : meu && <Markdown text={meu} className="di-meu" />}
    {!!x?.plano?.length && <div className="di-plano"><small><Ic n="sunrise" /> Plano para o dia seguinte</small><ul>{x.plano.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}
    {x?.fechamento && <details className="di-fecha"><summary><Ic n="moon" /> Fechamento do dia</summary><Markdown text={x.fechamento} /></details>}
    {o.paginas.length > 0 && <div className="di-pgs">{o.paginas.map(n => <button key={n.id} className="btn ghost sm" onClick={() => { requestNote(n.id); window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'notas' })) }}><Ic n="file-text" /> Abrir a página do caderno</button>)}</div>}
  </article>
}

/** Campo que salva sozinho: um instante depois de parar de digitar, ao sair do campo e ao trocar de tela. */
function Escrever({ dia, valor, temAntigo, foco }: { dia: string; valor: string; temAntigo: boolean; foco: boolean }) {
  const { guardarNoDiario } = useStore()
  const [v, setV] = useState(valor), sujo = useRef<string | null>(null), t = useRef<ReturnType<typeof setTimeout>>()
  // chegou texto de outro aparelho ou janela e você não está no meio de uma frase
  useEffect(() => { if (sujo.current === null) setV(valor) }, [valor])
  const salva = useRef(() => { /* preenchido abaixo */ })
  salva.current = () => { clearTimeout(t.current); if (sujo.current === null) return; const texto = sujo.current; sujo.current = null; guardarNoDiario(dia, { texto, ...(temAntigo ? { antigo: '' } : {}) }) }
  useEffect(() => { const s = () => salva.current(); window.addEventListener('pagehide', s); return () => { window.removeEventListener('pagehide', s); s() } }, [])
  return <textarea className="input di-txt" rows={3} autoFocus={foco} aria-label={`Anotações de ${porExtenso(dia)}`} placeholder={perguntaDe(dia)} value={v}
    onChange={e => { setV(e.target.value); sujo.current = e.target.value; clearTimeout(t.current); t.current = setTimeout(() => salva.current(), 700) }} onBlur={() => salva.current()} />
}
