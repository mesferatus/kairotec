/*
 * Chaves e tokens (GitHub da sincronização, senha da sincronização, conta Microsoft, chave do servidor de IA,
 * ElevenLabs). No app de PC ficam cifrados com o cofre do Windows (DPAPI, via Electron safeStorage): quem copiar
 * a pasta do app para outro computador ou usuário não consegue lê-los. No navegador ficam como antes.
 * Valores antigos em texto puro são cifrados na primeira leitura.
 */
const PREFIXO = 'ss1:'
const cofre = () => (typeof window !== 'undefined' ? window.kairotecDesktop : undefined)

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem acesso */ } },
  del: (k: string) => { try { localStorage.removeItem(k) } catch { /* sem acesso */ } },
}

export function lerSegredo(k: string): string | null {
  const v = ls.get(k); if (v === null) return null
  const c = cofre()
  if (v.startsWith(PREFIXO)) return c?.decifrar?.(v.slice(PREFIXO.length)) ?? null
  if (c?.cifrar) gravarSegredo(k, v) // migra o valor antigo
  return v
}

export function gravarSegredo(k: string, v: string | null | undefined) {
  if (!v) { ls.del(k); return }
  const x = cofre()?.cifrar?.(v)
  ls.set(k, x ? PREFIXO + x : v)
}
