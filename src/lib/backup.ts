/*
 * Backup automático diário.
 *  • Guarda as cópias dos últimos 7 dias no próprio aparelho (IndexedDB), uma por dia.
 *  • No app de PC (.exe), grava também um arquivo em Documentos\Kairotec\Backups.
 * Assim nada se perde mesmo se a sincronização ou o token pararem de funcionar.
 */
import type { Data } from './types'
import { kvGet, kvSet } from './idb'
import { encryptText, senhaSync } from './cloudsync'

export interface Backup { at: string; size: number; data: Data }
const KEY = 'backups', KEEP = 7, DAY = 864e5

export const listBackups = async () => ((await kvGet<Backup[]>(KEY).catch(() => undefined)) ?? [])

export async function makeBackup(d: Data, force = false): Promise<Backup | null> {
  if (new URLSearchParams(location.search).has('convidado')) return null
  const all = await listBackups()
  if (!force && all[0] && Date.now() - new Date(all[0].at).getTime() < DAY) return null
  const json = JSON.stringify(d), b: Backup = { at: new Date().toISOString(), size: json.length, data: JSON.parse(json) }
  await kvSet(KEY, [b, ...all].slice(0, KEEP))
  // arquivo no PC: cifrado com a senha da sincronização, se você usa uma
  try { const pass = senhaSync(); await window.kairotecDesktop?.backup?.(pass ? await encryptText(json, pass) : json) } catch { /* sem arquivo, segue só no aparelho */ }
  // celular: também na pasta que você escolheu (se escolheu)
  try {
    const { pastaBackupAtual, salvarNaPastaBackup } = await import('./pastaBackup')
    if (await pastaBackupAtual()) { const pass = senhaSync(); await salvarNaPastaBackup(pass ? await encryptText(json, pass) : json) }
  } catch { /* fora do Android */ }
  // nuvem: um arquivo por dia num Gist secreto separado (só se a sincronização estiver ligada)
  try { const { backupNuvem } = await import('./backupNuvem'); await backupNuvem(d) } catch { /* sem internet, tenta amanhã */ }
  return b
}
