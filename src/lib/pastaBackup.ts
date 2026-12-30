/** Backup numa pasta do celular que você escolhe (app Android). */
import { iso } from './date'
import { Capacitor, registerPlugin } from '@capacitor/core'

interface PastaBackupPlugin {
  escolher(): Promise<{ nome: string }>
  info(): Promise<{ nome: string | null }>
  esquecer(): Promise<void>
  salvar(o: { nome: string; texto: string }): Promise<void>
}
const nativo = () => { try { return Capacitor.isNativePlatform() } catch { return false } }
const P = registerPlugin<PastaBackupPlugin>('PastaBackup')

export const pastaBackupDisponivel = nativo
export const escolherPastaBackup = () => P.escolher().then(r => r.nome).catch(() => null)
export const pastaBackupAtual = () => nativo() ? P.info().then(r => r.nome).catch(() => null) : Promise.resolve(null)
export const esquecerPastaBackup = () => P.esquecer().catch(() => {})
/** Um arquivo por dia (kairotec-AAAA-MM-DD.json); regrava se já existir. */
export async function salvarNaPastaBackup(texto: string) {
  if (!nativo()) return false
  try { await P.salvar({ nome: `kairotec-${iso(new Date())}.json`, texto }); return true } catch { return false }
}
