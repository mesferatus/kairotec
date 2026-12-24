import { Seg } from './ui'
import { pedirAbaKai, type AbaKai } from '../lib/nav'

/** Abas da Kai: conversa, rotinas (tela própria, que mora aqui dentro) e configurar. */
export function AbasKai({ aba, mudar }: { aba: AbaKai; mudar?: (v: 'conversa' | 'config') => void }) {
  const ir = (v: string) => window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: v }))
  return <Seg value={aba} onChange={v => { if (v === 'rotinas') ir('rotinas'); else if (mudar) mudar(v); else { pedirAbaKai(v); ir('assistente') } }}
    options={[{ v: 'conversa', l: 'Conversa' }, { v: 'rotinas', l: 'Rotinas' }, { v: 'config', l: 'Configurar' }]} />
}
