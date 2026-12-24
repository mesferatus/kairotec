import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'
import { Modal } from './ui'
import { cartoesParaHoje, cartoesDasNotas, responder, type Cartao } from '../lib/cartoes'
import { Ic } from './Ic'

/** Estudar os cartões do dia (gerados das notas). Evento kairotec:estudar. */
export default function Estudar() {
  const { data, replaceAll } = useStore()
  const [fila, setFila] = useState<Cartao[] | null>(null)
  const [virado, setVirado] = useState(false)
  const [acertos, setAcertos] = useState(0)
  useEffect(() => { const h = () => { setFila(cartoesParaHoje(data).slice(0, 30)); setVirado(false); setAcertos(0) }; window.addEventListener('kairotec:estudar', h); return () => window.removeEventListener('kairotec:estudar', h) }, [data])
  if (!fila) return null
  const c = fila[0], total = cartoesDasNotas(data).length
  const resp = (ok: boolean) => { replaceAll({ ...data, cartoes: responder(data, c.id, ok) }); if (ok) setAcertos(a => a + 1); setVirado(false); setFila(f => ok ? f!.slice(1) : [...f!.slice(1), c]) }
  return <Modal open onClose={() => setFila(null)} title={`🧠 Cartões de estudo${c ? ` · faltam ${fila.length}` : ''}`}>
    {!total ? <div className="muted" style={{ fontSize: 14, lineHeight: 1.6 }}>Ainda não há cartões. Nas suas páginas, escreva:<br /><code>O que é OTIF? :: Entregas no prazo e completas</code><br />ou <code>P: …</code> numa linha e <code>R: …</code> na seguinte, ou um título terminando com “?” e a resposta embaixo.</div>
      : !c ? <div style={{ textAlign: 'center', padding: 20 }}><div style={{ fontSize: 40 }}><Ic n="party-popper" /></div><b>Pronto por hoje!</b><p className="muted">{acertos ? `${acertos} acertos. ` : ''}Os próximos cartões aparecem nos dias certos para fixar na memória.</p></div>
      : <div className="estudo">
        <button className={`estudo-c ${virado ? 'virado' : ''}`} onClick={() => setVirado(v => !v)} aria-label={virado ? 'Ver a pergunta' : 'Ver a resposta'}>
          <small className="muted">{virado ? 'Resposta' : 'Pergunta'} · {c.pagina}</small><div className="estudo-t">{virado ? c.verso : c.frente}</div>{!virado && <small className="muted">toque para ver a resposta</small>}</button>
        {virado && <div className="row" style={{ gap: 8 }}><button className="btn" style={{ flex: 1 }} onClick={() => resp(false)}><Ic n="x" /> Errei</button><button className="btn primary" style={{ flex: 1 }} onClick={() => resp(true)}><Ic n="circle-check" /> Acertei</button></div>}
      </div>}
  </Modal>
}
