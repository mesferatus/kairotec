// Página com senha: o conteúdo fica CIFRADO (AES-GCM, chave derivada da senha com PBKDF2).
// O texto aberto só existe na memória enquanto a página está destrancada — nunca é salvo.
export interface Cofre { sal: string; iv: string; dados: string }

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const deB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export async function chaveDe(senha: string, sal: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal as BufferSource, iterations: 150_000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function cifrarCom(chave: CryptoKey, sal: string, texto: string): Promise<Cofre> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const dados = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(texto)))
  return { sal, iv: b64(iv), dados: b64(dados) }
}

export async function cifrar(texto: string, senha: string): Promise<{ cofre: Cofre; chave: CryptoKey }> {
  const sal = crypto.getRandomValues(new Uint8Array(16)), chave = await chaveDe(senha, sal)
  return { cofre: await cifrarCom(chave, b64(sal), texto), chave }
}

/** Lança erro se a senha estiver errada. */
export async function decifrar(c: Cofre, senha: string): Promise<{ texto: string; chave: CryptoKey }> {
  const chave = await chaveDe(senha, deB64(c.sal))
  const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(c.iv) as BufferSource }, chave, deB64(c.dados) as BufferSource)
  return { texto: new TextDecoder().decode(claro), chave }
}
