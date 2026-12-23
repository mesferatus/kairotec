import { useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import { StoreProvider } from '../lib/store'
import { EditorsProvider } from './editors'
import { Toasts } from './Barra'
import { requestNote } from '../lib/nav'
import Notes from '../views/Notes'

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
  return <MotionConfig reducedMotion="user"><StoreProvider><EditorsProvider>
    <div className="solo-w"><Notes /></div>
    <Toasts isMob={false} />
  </EditorsProvider></StoreProvider></MotionConfig>
}
