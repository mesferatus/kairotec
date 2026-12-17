/*
 * Chaves e tokens (GitHub da sincronização, senha da sincronização, conta Microsoft, chave do servidor de IA,
 * ElevenLabs).
 * - App de PC: cifrados com o cofre do Windows (DPAPI, via Electron safeStorage).
 * - Navegador e celular: cifrados com AES-GCM usando uma chave NÃO exportável guardada no IndexedDB do
 *   aparelho. O localStorage só vê texto cifrado; um script ou extensão que copie o localStorage não leva a
 *   chave junto, e quem copiar os arquivos do navegador para outro aparelho também não.
 * Valores antigos em texto puro são cifrados na primeira leitura.
 *
 * A leitura é síncrona (o resto do app chama lerSegredo direto). Por isso iniciarSegredos() roda antes de
 * abrir o app: carrega a chave e decifra tudo para a memória. Gravar atualiza a memória na hora e o
 * localStorage logo em seguida, já cifrado.
 */
const PREFIXO = 'ss1:', WEB = 'wc1:'
const cofre = () => (typeof window !== 'undefined' ? window.kairotecDesktop : undefined)

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem acesso */ } },
  del: (k: string) => { try { localStorage.removeItem(k) } catch { /* sem acesso */ } },
  chaves: () => { try { return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((k): k is string => !!k) } catch { return [] } },
}

const memoria = new Map<string, string>()
let chave: CryptoKey | null = null
const versao = new Map<string, number>() // evita que uma gravação antiga termine depois da nova

const b64 = (u: Uint8Array) => btoa(Array.from(u, c => String.fromCharCode(c)).join(''))
const deB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const sutil = () => (typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null)

async function cifrarWeb(k: CryptoKey, txt: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const c = new Uint8Array(await sutil()!.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(txt)))
  const tudo = new Uint8Array(iv.length + c.length); tudo.set(iv); tudo.set(c, iv.length)
  return WEB + b64(tudo)
}
async function decifrarWeb(k: CryptoKey, v: string) {
  const tudo = deB64(v.slice(WEB.length))
  const p = await sutil()!.decrypt({ name: 'AES-GCM', iv: tudo.slice(0, 12) }, k, tudo.slice(12))
  return new TextDecoder().decode(p)
}

/** Guarda a chave do aparelho (IndexedDB guarda CryptoKey sem expor os bytes). */
async function chaveDoAparelho(): Promise<CryptoKey | null> {
  const s = sutil(); if (!s || typeof indexedDB === 'undefined') return null
  const { kvGet, kvSet } = await import('./idb')
  const k = await kvGet<CryptoKey>('segredo-chave').catch(() => undefined)
  if (k) return k
  const nova = await s.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  await kvSet('segredo-chave', nova)
  return nova
}

function persistir(k: string, v: string) {
  const n = (versao.get(k) ?? 0) + 1; versao.set(k, n)
  if (!chave) { ls.set(k, v); return }
  cifrarWeb(chave, v).then(x => { if (versao.get(k) === n) ls.set(k, x) }).catch(() => { if (versao.get(k) === n) ls.set(k, v) })
}

/** Roda uma vez antes de abrir o app (no navegador e no celular). No PC não faz nada. */
export async function iniciarSegredos(chaveTeste?: CryptoKey | null) {
  if (cofre()?.cifrar) return
  try { chave = chaveTeste !== undefined ? chaveTeste : await chaveDoAparelho() } catch { chave = null }
  if (!chave) return
  for (const k of ls.chaves()) {
    const v = ls.get(k)
    if (v?.startsWith(WEB)) {
      try { memoria.set(k, await decifrarWeb(chave, v)) } catch { ls.del(k) } // chave perdida: pede de novo
    }
  }
}

export function lerSegredo(k: string): string | null {
  const c = cofre()
  if (c?.cifrar) {
    const v = ls.get(k); if (v === null) return null
    if (v.startsWith(PREFIXO)) return c.decifrar?.(v.slice(PREFIXO.length)) ?? null
    gravarSegredo(k, v) // migra o valor antigo
    return v
  }
  if (memoria.has(k)) return memoria.get(k)!
  const v = ls.get(k); if (v === null || v.startsWith(WEB)) return null
  memoria.set(k, v); if (chave) persistir(k, v) // migra o valor antigo
  return v
}

export function gravarSegredo(k: string, v: string | null | undefined) {
  const c = cofre()
  if (!v) { memoria.delete(k); versao.set(k, (versao.get(k) ?? 0) + 1); ls.del(k); return }
  if (c?.cifrar) { const x = c.cifrar(v); ls.set(k, x ? PREFIXO + x : v); return }
  memoria.set(k, v); persistir(k, v)
}

/** Só para testes. */
export function __zerarSegredos() { memoria.clear(); versao.clear(); chave = null }
