import { NOVIDADES, naoVistas } from '../lib/novidades'
import { useStore } from '../lib/store'
import { Btn, Modal } from './ui'

/** Mostra uma vez o que mudou desde a última vez que você abriu o app. */
export function Novidades({ pode }: { pode: boolean }) {
  const { data, setSettings } = useStore()
  const vista = data.settings.novidadesVistas, lista = naoVistas(vista)
  const fechar = () => setSettings({ novidadesVistas: NOVIDADES[0].id })
  return <Modal open={pode && lista.length > 0} onClose={fechar} title="✨ O que há de novo" footer={<Btn variant="primary" onClick={fechar}>Legal!</Btn>}>
    {lista.map(n => <div key={n.id}><small className="muted">{n.data}</small>
      <ul style={{ margin: '6px 0 0', paddingLeft: 18, display: 'grid', gap: 6 }}>{n.itens.map(x => <li key={x}>{x}</li>)}</ul></div>)}
  </Modal>
}
