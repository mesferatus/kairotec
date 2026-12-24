import { NOVIDADES, naoVistas } from '../lib/novidades'
import { useStore } from '../lib/store'
import { Btn, Modal } from './ui'
import { Ic } from './Ic'
import { nomeIcone, todosIcones } from '../lib/comIcones'

/** Mostra uma vez o que mudou desde a última vez que você abriu o app. */
export function Novidades({ pode }: { pode: boolean }) {
  const { data, setSettings } = useStore()
  const vista = data.settings.novidadesVistas, lista = naoVistas(vista)
  const fechar = () => setSettings({ novidadesVistas: NOVIDADES[0].id })
  return <Modal open={pode && lista.length > 0} onClose={fechar} title="✨ O que há de novo" footer={<Btn variant="primary" onClick={fechar}>Legal!</Btn>}>
    <div className="nov-l">{lista.slice(0, 3).map(n => <section key={n.id}><small className="muted">{n.data}</small>
      <div className="nov-g">{n.itens.map(x => { const m = /^(\p{Extended_Pictographic}\uFE0F?|[⇆⇅◫⛶＋])\s*/u.exec(x)
        return <div key={x} className="nov-c"><span className="nov-e" aria-hidden><Ic n={(m && nomeIcone(m[1])) || 'sparkles'} /></span><span>{todosIcones(m ? x.slice(m[0].length) : x)}</span></div> })}</div></section>)}</div>
  </Modal>
}
