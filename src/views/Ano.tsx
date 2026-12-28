import { useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { Page, Btn, Icon } from '../components/ui'
import { iso, today } from '../lib/date'
import { eventsOn } from '../lib/recur'
import { feriado } from '../lib/feriados'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

/** Visão do ano: 12 meses com a "carga" de cada dia, feriados, marcos dos projetos e entregas por mês. */
export default function Ano({ switcher, abrirMes }: { switcher: ReactNode; abrirMes: (y: number, m: number) => void }) {
  const { data } = useStore()
  const [y, setY] = useState(() => new Date().getFullYear())
  const t = today(), ws = data.settings.weekStart
  const carga = useMemo(() => {
    const c = new Map<string, number>()
    for (let m = 0; m < 12; m++) for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) { const ds = iso(new Date(y, m, d)); const n = eventsOn(data.events, ds).length; if (n) c.set(ds, n) }
    for (const x of data.tasks) if (x.due?.startsWith(String(y)) && x.status !== 'done') c.set(x.due, (c.get(x.due) ?? 0) + 1)
    return c
  }, [data.events, data.tasks, y])
  const marcos = data.projects.filter(p => !p.arquivado).flatMap(p => (p.milestones ?? []).filter(m => m.date?.startsWith(String(y))).map(m => ({ ...m, p })))
  const max = Math.max(1, ...carga.values())
  return <Page>
    <div className="head"><div><h1>{y}</h1><p>Mais forte = mais coisa no dia · toque num mês para abrir</p></div><div className="sp" />
      {switcher}
      <div className="row" style={{ gap: 6 }}><Btn variant="icon" onClick={() => setY(y - 1)} aria-label="Ano anterior"><Icon n="left" /></Btn><Btn onClick={() => setY(new Date().getFullYear())}>Este ano</Btn><Btn variant="icon" onClick={() => setY(y + 1)} aria-label="Próximo ano"><Icon n="right" /></Btn></div></div>
    <div className="ano">
      {MESES.map((nome, m) => {
        const vazio = (new Date(y, m, 1).getDay() - ws + 7) % 7, dias = new Date(y, m + 1, 0).getDate()
        const ms = marcos.filter(x => +x.date!.slice(5, 7) === m + 1)
        const entregas = data.tasks.filter(x => x.due?.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`)).length
        return <motion.button key={m} className="ano-mes" onClick={() => abrirMes(y, m)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: m * .02 }}>
          <div className="ano-h"><b>{nome}</b><small className="muted">{entregas ? `${entregas} entrega${entregas > 1 ? 's' : ''}` : ''}</small></div>
          <div className="ano-g">{Array.from({ length: vazio }, (_, i) => <i key={'v' + i} />)}
            {Array.from({ length: dias }, (_, i) => { const ds = iso(new Date(y, m, i + 1)), n = carga.get(ds) ?? 0, f = feriado(ds)
              return <i key={ds} title={`${i + 1}/${m + 1}${n ? ` · ${n} item(ns)` : ''}${f ? ` · ${f}` : ''}`} className={`${ds === t ? 'hoje' : ''} ${f ? 'fer' : ''}`}
                style={n ? { background: `color-mix(in srgb, var(--accent) ${25 + n / max * 75}%, transparent)`, color: n / max > .4 ? 'var(--accent-ink)' : 'var(--text)' } : undefined}>{i + 1}</i> })}</div>
          {ms.length > 0 && <div className="ano-marcos">{ms.slice(0, 3).map((x, i) => <span key={i} className={x.done ? 'feito' : ''}><span className="dot" style={{ background: x.p.color }} />{x.title}</span>)}</div>}
        </motion.button>
      })}
    </div>
  </Page>
}
