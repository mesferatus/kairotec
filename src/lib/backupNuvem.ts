/*
 * Backup diário na nuvem: um Gist secreto separado ("Kairotec · backups diários") com um arquivo por dia,
 * cifrado com a senha da sincronização (se você usa uma). Guarda os 14 últimos dias.
 */
import { iso } from './date'
import type { Data } from './types'
import { decryptText, encryptText, gh, senhaSync, syncConnected } from './cloudsync'

const K = 'kairotec:backup-gist', MANTER = 14
const nome = (dia: string) => `backup-${dia}.json`

export async function backupNuvem(d: Data, agora = new Date()): Promise<boolean> {
  if (!syncConnected()) return false
  const json = JSON.stringify(d), pass = senhaSync(), conteudo = pass ? await encryptText(json, pass) : json
  const dia = iso(agora)
  let id = localStorage.getItem(K)
  if (!id) {
    // outro aparelho já criou?
    const l = await gh('/gists?per_page=100') as { id: string; description: string }[]
    id = l.find(g => g.description === 'Kairotec · backups diários')?.id ?? null
  }
  if (!id) { const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: 'Kairotec · backups diários', public: false, files: { [nome(dia)]: { content: conteudo } } }) }) as { id: string }; localStorage.setItem(K, g.id); return true }
  localStorage.setItem(K, id)
  const antigos = (await listarBackupsNuvem()).slice(MANTER - 1).filter(n => n !== nome(dia))
  await gh(`/gists/${id}`, { method: 'PATCH', body: JSON.stringify({ files: { [nome(dia)]: { content: conteudo }, ...Object.fromEntries(antigos.map(n => [n, null])) } }) })
  return true
}

export async function listarBackupsNuvem(): Promise<string[]> {
  const id = localStorage.getItem(K); if (!id || !syncConnected()) return []
  const g = await gh(`/gists/${id}`) as { files: Record<string, unknown> }
  return Object.keys(g.files).filter(n => /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort().reverse()
}

export async function lerBackupNuvem(arquivo: string): Promise<Data> {
  const id = localStorage.getItem(K)!
  const g = await gh(`/gists/${id}`) as { files: Record<string, { content: string; truncated?: boolean; raw_url: string }> }
  const f = g.files[arquivo]; let t = f.truncated ? await (await fetch(f.raw_url)).text() : f.content
  if (t.startsWith('KTENC1.')) t = await decryptText(t, senhaSync())
  return JSON.parse(t) as Data
}
