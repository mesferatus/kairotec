import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { Modal } from './ui'
import { perguntar } from './Dialogo'
import { naEntrada, semanaAtual } from '../lib/tarefasExtra'
import { fmt, iso, addDays } from '../lib/date'
import { Ic } from './Ic'

/** Revisão semanal guiada: 1) esvaziar a caixa de entrada, 2) olhar os projetos, 3) escolher as 3 da semana. Abre pelo evento kairotec:revisao-guiada. */
export default function RevisaoGuiada() {
  const { data, upsertTask, removeTask, setSettings, toast } = useStore()
  const [passo, setPasso] = useState<number | null>(null)
  const [tres, setTres] = useState<string[]>([])
  useEffect(() => { const h = () => { setPasso(0); setTres(data.settings.tresDaSemana?.semana === semanaAtual() ? data.settings.tresDaSemana.ids : []) }; window.addEventListener('kairotec:revisao-guiada', h); return () => window.removeEventListener('kairotec:revisao-guiada', h) }, [data.settings.tresDaSemana])
  if (passo === null) return null
  const entrada = data.tasks.filter(naEntrada), hoje = iso(new Date()), daqui14 = iso(addDays(new Date(), 14))
  const projetos = data.projects.filter(p => !p.arquivado).map(p => { const ab = data.tasks.filter(t => t.projectId === p.id && t.status !== 'done'); return { p, ab: ab.length, atras: ab.filter(t => t.due && t.due < hoje).length, semAcao: !ab.length } })
  const candidatas = data.tasks.filter(t => t.status !== 'done' && (tres.includes(t.id) || (t.due && t.due <= daqui14) || t.priority === 'alta')).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')).slice(0, 30)
  const TIT = ['1 · Esvaziar a caixa de entrada', '2 · Olhar os projetos', '3 · Escolher as 3 da semana', 'Pronto! 🎉']
  const fim = () => { setSettings({ tresDaSemana: { semana: semanaAtual(), ids: tres } }); setPasso(3) }
  return <Modal open onClose={() => setPasso(null)} title={`Revisão da semana · ${TIT[passo]}`} footer={<div className="row" style={{ gap: 8, width: '100%' }}>
    {passo > 0 && passo < 3 && <button className="btn ghost" onClick={() => setPasso(passo - 1)}>← Voltar</button>}<span style={{ flex: 1 }} />
    {passo < 2 && <button className="btn primary" onClick={() => setPasso(passo + 1)}>Próximo →</button>}
    {passo === 2 && <button className="btn primary" onClick={fim}>Concluir revisão</button>}
    {passo === 3 && <button className="btn primary" onClick={() => setPasso(null)}>Fechar</button>}</div>}>
    {passo === 0 && <div className="rev-l">
      <p className="muted" style={{ marginTop: 0 }}>Tudo que entrou sem projeto e sem prazo. Dê um destino a cada item (ou apague o que não importa mais).</p>
      {!entrada.length && <div className="muted" style={{ padding: 12 }}><Ic n="sparkles" /> Caixa de entrada vazia.</div>}
      {entrada.map(t => <div key={t.id} className="rev-i"><span style={{ flex: 1, minWidth: 0 }}>{t.title}</span>
        <select className="input" aria-label={`Projeto de ${t.title}`} value="" onChange={e => { if (e.target.value) upsertTask({ id: t.id, projectId: e.target.value }) }} style={{ width: 140 }}><option value="">Projeto…</option>{data.projects.filter(p => !p.arquivado).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <input className="input" type="date" aria-label={`Prazo de ${t.title}`} onChange={e => { if (e.target.value) upsertTask({ id: t.id, due: e.target.value }) }} style={{ width: 140 }} />
        <button className="btn ghost sm" onClick={() => { removeTask(t.id); toast('Apagada (dá para recuperar na lixeira)') }} aria-label={`Apagar ${t.title}`}><Ic n="trash-2" /></button></div>)}
    </div>}
    {passo === 1 && <div className="rev-l">
      <p className="muted" style={{ marginTop: 0 }}>Cada projeto ativo precisa de uma próxima ação. Os marcados em laranja estão sem nenhuma tarefa aberta.</p>
      {projetos.map(({ p, ab, atras, semAcao }) => <div key={p.id} className="rev-i"><span className="dot" style={{ background: p.color }} /><b style={{ flex: 1 }}>{p.icone ?? ''} {p.name}</b>
        <span className="chip">{ab} abertas</span>{atras > 0 && <span className="chip" style={{ color: 'var(--warn)' }}>{atras} atrasadas</span>}
        {semAcao && <button className="btn ghost sm" style={{ color: 'var(--warn)' }} onClick={async () => { const t = await perguntar(`Próxima ação de ${p.name}`, { ok: 'Criar' }); if (t?.trim()) upsertTask({ title: t.trim(), projectId: p.id, status: 'todo', priority: 'media' }) }}>+ próxima ação</button>}</div>)}
      {!projetos.length && <div className="muted" style={{ padding: 12 }}>Nenhum projeto ativo.</div>}
    </div>}
    {passo === 2 && <div className="rev-l">
      <p className="muted" style={{ marginTop: 0 }}>Escolha até 3 entregas que fazem a semana valer a pena ({tres.length}/3). Elas aparecem em Entregas → <Ic n="star" /> As 3 da semana.</p>
      {candidatas.map(t => { const on = tres.includes(t.id); return <label key={t.id} className={`rev-i ${on ? 'on' : ''}`}><input type="checkbox" checked={on} disabled={!on && tres.length >= 3} onChange={() => setTres(on ? tres.filter(x => x !== t.id) : [...tres, t.id])} />
        <span style={{ flex: 1 }}>{t.title}</span>{t.due && <small className="muted">{fmt(t.due)}</small>}</label> })}
    </div>}
    {passo === 3 && <div style={{ padding: '8px 0' }}><p>Revisão feita. Caixa de entrada com {entrada.length} {entrada.length === 1 ? 'item' : 'itens'}, {projetos.filter(x => x.semAcao).length} projeto(s) sem próxima ação.</p>
      {tres.length > 0 && <><b>Suas 3 da semana:</b><ol>{tres.map(id => <li key={id}>{data.tasks.find(t => t.id === id)?.title}</li>)}</ol></>}</div>}
  </Modal>
}
