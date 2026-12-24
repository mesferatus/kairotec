import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStore } from '../lib/store'
import { Page, Card, Btn, Icon } from '../components/ui'
import { makeRoutines, takeReady, type Result } from '../lib/rotinas'
import type { RotinaAgenda } from '../lib/types'
import { comIcones } from '../lib/comIcones'

const DIAS = [['-1', 'Todo dia'], ['1', 'Segunda'], ['2', 'Terça'], ['3', 'Quarta'], ['4', 'Quinta'], ['5', 'Sexta'], ['6', 'Sábado'], ['0', 'Domingo']]

export default function Routines() {
  const store = useStore(); const { data } = store
  const [out, setOut] = useState<Record<string, Result>>({})

  const routines = makeRoutines(store)
  // resultados das rotinas que rodaram sozinhas aparecem abertos
  useEffect(() => {
    const ids = takeReady(); if (!ids.length) return
    setOut(o => ({ ...o, ...Object.fromEntries(routines.filter(r => ids.includes(r.id)).map(r => [r.id, r.run(data)])) }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const ag = (id: string): RotinaAgenda => data.settings.rotinas?.[id] ?? { on: false, dia: -1, hora: '08:00' }
  const setAg = (id: string, p: Partial<RotinaAgenda>) => store.setSettings({ rotinas: { ...data.settings.rotinas, [id]: { ...ag(id), ...p } } })

  return <Page>
    <div className="head"><div><h1>Rotinas</h1><p>Atalhos prontos que olham suas tarefas e agenda e te dão uma resposta em 1 clique. Aperte <b>Rodar</b> para ver o resultado aqui; nada muda sem você confirmar. Marque <b>Rodar sozinha</b> para receber o resultado como aviso no dia e hora que escolher (ex.: relatório toda sexta às 17h).</p></div></div>
    <div className="routines">
      {routines.map((r, i) => <Card key={r.id} delay={i * .05}>
        <div className="agent" style={{ padding: 0 }}>
          <div className="ic">{comIcones(r.icon)}</div>
          <div><b>{r.name}</b><div className="muted" style={{ fontSize: 13 }}>{r.desc}</div></div>
          <Btn variant="sm" onClick={() => setOut(o => ({ ...o, [r.id]: r.run(data) }))}><Icon n="play" s={12} /> Rodar</Btn>
        </div>
        <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap', fontSize: 13 }}>
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={ag(r.id).on} onChange={e => setAg(r.id, { on: e.target.checked })} aria-label={`Rodar ${r.name} sozinha`} /> Rodar sozinha</label>
          {ag(r.id).on && <>
            <select className="input" style={{ width: 'auto', height: 30 }} value={String(ag(r.id).dia)} onChange={e => setAg(r.id, { dia: Number(e.target.value) })} aria-label="Dia">
              {DIAS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <input type="time" className="input" style={{ width: 125, height: 30 }} value={ag(r.id).hora} onChange={e => e.target.value && setAg(r.id, { hora: e.target.value })} aria-label="Horário" />
          </>}
        </div>
        <AnimatePresence>{out[r.id] && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <div className="out">{out[r.id].text}</div>
          <div className="row" style={{ marginTop: 10, justifyContent: 'flex-end' }}>
            {r.id === 'status' && <Btn variant="sm" onClick={() => { navigator.clipboard.writeText(out[r.id].text); store.toast('Copiado') }}>Copiar</Btn>}
            {out[r.id].action && <Btn variant="sm primary" onClick={() => { out[r.id].action!.run(); setOut(o => { const c = { ...o }; delete c[r.id]; return c }) }}><Icon n="check" s={13} /> {out[r.id].action!.label}</Btn>}
          </div>
        </motion.div>}</AnimatePresence>
      </Card>)}
    </div>
  </Page>
}
