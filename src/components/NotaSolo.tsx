import { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { StoreProvider } from '../lib/store'
import { EditorsProvider } from './editors'
import { Toasts } from './Barra'
import { requestNote } from '../lib/nav'
import Notes from '../views/Notes'
import { Ic } from './Ic'

/**
 * Página do caderno numa janela só dela (PC: "Abrir em outra janela").
 * Só o caderno: sem lembretes, rotinas ou Kai repetidos — a janela principal cuida disso.
 * Os dados andam entre as janelas pelo canal 'kairotec-dados' do store.
 */
export function NotaSolo({ id }: { id: string }) {
  useEffect(() => {
    document.documentElement.classList.add('solo')
    requestNote(id)
    const t = setTimeout(() => requestNote(id), 400)
    return () => clearTimeout(t)
  }, [id])
  const [topo, setTopo] = useState(false)
  return <MotionConfig reducedMotion="user"><StoreProvider><EditorsProvider>
    <div className="solo-w"><Notes /></div>
    {window.kairotecDesktop?.sempreNoTopo && <button className={`solo-topo ${topo ? 'on' : ''}`} title={topo ? 'Deixar de ficar por cima' : 'Sempre por cima das outras janelas'} aria-pressed={topo}
      onClick={async () => setTopo(await window.kairotecDesktop!.sempreNoTopo!(!topo))}><Ic n="pin" /></button>}
    <Toasts isMob={false} />
  </EditorsProvider></StoreProvider></MotionConfig>
}
