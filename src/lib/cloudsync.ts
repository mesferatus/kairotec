import { juntarDias } from './diario'
import type { Data } from './types'
import { juntarAjustes, maisRecente } from './carimbo'
import { lerSegredo, gravarSegredo } from './segredo'

/*
 * Sincronização entre aparelhos usando um Gist secreto da sua conta do GitHub.
 * O token fica só neste aparelho (nunca vai para backup, Excel ou OneDrive).
 */
const K_TOKEN = 'kairotec:sync-token', K_GIST = 'kairotec:sync-gist', K_BASE = 'kairotec:sync-base'
const FILE = 'kairotec-dados.json', API = 'https://api.github.com'

const SEGREDOS = new Set(['kairotec:sync-token', 'kairotec:sync-pass'])
const get = (k: string) => { if (SEGREDOS.has(k)) return lerSegredo(k) ?? undefined; try { return localStorage.getItem(k) ?? undefined } catch { return undefined } }
const set = (k: string, v?: string) => { if (SEGREDOS.has(k)) return gravarSegredo(k, v); try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* ignore */ } }
export const syncConnected = () => !!get(K_TOKEN) && !!get(K_GIST)

// ---------------- criptografia com a sua senha (AES-GCM + PBKDF2) ----------------
// A senha fica só neste aparelho. Sem ela, o arquivo na nuvem é ilegível — nem o GitHub consegue ler.
const K_PASS = 'kairotec:sync-pass', ENC = 'KTENC1.'
export const hasSyncPass = () => !!get(K_PASS)
/** senha da sincronização (para cifrar o arquivo de backup do PC) */
export const senhaSync = () => get(K_PASS)
export const setSyncPass = (p?: string) => set(K_PASS, p?.trim() ? p : undefined)
const b64 = (u: Uint8Array) => { let s = ''; u.forEach(c => { s += String.fromCharCode(c) }); return btoa(s) }
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
async function keyOf(pass: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
export async function encryptText(txt: string, pass: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(pass, salt), new TextEncoder().encode(txt)))
  const all = new Uint8Array(28 + ct.length); all.set(salt); all.set(iv, 16); all.set(ct, 28)
  return ENC + b64(all)
}
export async function decryptText(txt: string, pass?: string): Promise<string> {
  if (!txt.startsWith(ENC)) return txt
  if (!pass) throw new Error('Os dados da nuvem estão protegidos por senha — digite a senha da sincronização')
  const all = unb64(txt.slice(ENC.length))
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(16, 28) }, await keyOf(pass, all.slice(0, 16)), all.slice(28))) }
  catch { throw new Error('Senha da sincronização errada') }
}
const pack = async (d: Data) => { const t = JSON.stringify(d), p = get(K_PASS); return p ? encryptText(t, p) : t }

export async function gh(path: string, init: RequestInit = {}) {
  const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${get(K_TOKEN)}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', ...init.headers } })
  if (r.status === 401) throw new Error('Token inválido ou expirado')
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`)
  return r.json()
}

/** Conecta: acha o gist do Kairotec na conta (outro aparelho já criou?) ou cria um novo. */
export async function connectSync(token: string, local: Data): Promise<{ remote?: Data }> {
  set(K_TOKEN, token.trim())
  try {
    const list: { id: string; files: Record<string, unknown> }[] = await gh('/gists?per_page=100')
    const found = list.find(g => g.files[FILE])
    if (found) { set(K_GIST, found.id); etag = undefined; return { remote: await pullRaw() } }
    const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: 'Kairotec · dados (não apague)', public: false, files: { [FILE]: { content: await pack(local) } } }) })
    set(K_GIST, g.id); set(K_BASE, local.updatedAt); return {}
  } catch (e) { set(K_TOKEN); set(K_GIST); throw e }
}
export function disconnectSync() { set(K_TOKEN); set(K_GIST); set(K_BASE) }

// ETag da última leitura: se nada mudou, o GitHub responde 304 sem corpo (não gasta dados nem limite)
let etag: { gist: string; tag: string } | undefined
async function pullRaw(): Promise<Data | undefined> {
  const id = get(K_GIST) ?? ''
  const r = await fetch(`${API}/gists/${id}`, { headers: { Authorization: `Bearer ${get(K_TOKEN)}`, Accept: 'application/vnd.github+json', ...(etag?.gist === id ? { 'If-None-Match': etag.tag } : {}) }, cache: 'no-store' })
  if (r.status === 304) return
  if (r.status === 401) throw new Error('Token inválido ou expirado')
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`)
  const g = await r.json()
  const tag = r.headers.get('ETag'); etag = tag ? { gist: id, tag } : undefined
  const f = g.files?.[FILE]; if (!f) return
  const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content
  return JSON.parse(await decryptText(txt, get(K_PASS)))
}

/**
 * Junta duas versões sem perder nada:
 *  • itens novos dos dois lados entram;
 *  • o que foi apagado em um aparelho (lista "apagados") some nos dois — nada "ressuscita";
 *  • mesmo item mudado nos dois: vale a edição mais recente (notas: updatedAt; o resto: editadoEm;
 *    item sem carimbo, de versões antigas: vale o local);
 *  • hábitos: junta os dias marcados nos dois aparelhos; diário: um registro por dia.
 */
export function mergeData(local: Data, remote: Data): Data {
  const tomb = new Map<string, string>()
  ;[...(remote.apagados ?? []), ...(local.apagados ?? [])].forEach(x => { if ((tomb.get(x.id) ?? '') < x.at) tomb.set(x.id, x.at) })
  // editado (ou restaurado) DEPOIS de apagado: o item volta e sai da lista de apagados
  const vivo = (x: { id: string }) => {
    const at = tomb.get(x.id); if (!at) return true
    const o = x as { editadoEm?: string; updatedAt?: string }
    if ((o.editadoEm ?? o.updatedAt ?? '') <= at) return false
    tomb.delete(x.id); return true
  }
  const alive = <T extends { id: string }>(xs: T[]) => xs.filter(vivo)
  const byId = <T extends { id: string }>(a: T[] = [], b: T[] = [], pick: (l: T, r: T) => T = l => l) => {
    const m = new Map(b.map(x => [x.id, x])); a.forEach(x => { const r = m.get(x.id); m.set(x.id, r ? pick(x, r) : x) }); return alive([...m.values()])
  }
  const newer = <T extends { updatedAt?: string }>(l: T, r: T) => ((r.updatedAt ?? '') > (l.updatedAt ?? '') ? r : l)
  const diario = new Map((remote.diario ?? []).map(x => [x.date, x])); (local.diario ?? []).forEach(x => diario.set(x.date, x))
  const habitos = byId(local.habitos, remote.habitos, (l, r) => ({ ...l, days: [...new Set([...l.days, ...r.days])].sort() }))
  const ajustes = juntarAjustes(local, remote)
  const junto: Data = {
    ...remote, ...local,
    projects: byId(local.projects, remote.projects, maisRecente), tasks: byId(local.tasks, remote.tasks, maisRecente), events: byId(local.events, remote.events, maisRecente),
    notes: byId(local.notes, remote.notes, newer),
    lembretes: byId(local.lembretes, remote.lembretes, (l, r) => ({ ...l, done: l.done || r.done })),
    gastos: byId(local.gastos, remote.gastos, maisRecente), metas: byId(local.metas, remote.metas, maisRecente),
    kpis: byId(local.kpis, remote.kpis, maisRecente),
    listas: byId(local.listas, remote.listas, maisRecente),
    cartoes: { ...remote.cartoes, ...local.cartoes },
    habitos, diario: [...diario.values()], diarioDias: byId(local.diarioDias, remote.diarioDias, juntarDias),
    ajustesEm: ajustes.ajustesEm, settings: { ...ajustes.settings, kai: byId((local.settings.kai ?? []).map(k => ({ ...k, id: k.frase })), (remote.settings.kai ?? []).map(k => ({ ...k, id: k.frase }))).map(({ frase, intent }) => ({ frase, intent })), kaiXp: Math.max(local.settings.kaiXp ?? 0, remote.settings.kaiXp ?? 0), diasDeUso: [...new Set([...(local.settings.diasDeUso ?? []), ...(remote.settings.diasDeUso ?? [])])].sort().slice(-400) },
    updatedAt: new Date().toISOString(),
  }
  // só agora: juntar as listas acima tira daqui o que voltou
  junto.apagados = [...tomb].map(([id, at]) => ({ id, at })).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 2000)
  return junto
}

/** junta o que veio de outra janela: itens pelo carimbo de edição; ajustes, da versão mais nova */
export function juntarJanelas(local: Data, outra: Data): Data {
  const m = mergeData(local, outra)
  return (outra.updatedAt ?? '') > (local.updatedAt ?? '') ? { ...m, settings: { ...m.settings, ...outra.settings }, timer: outra.timer } : m
}

/**
 * Itens que existem nos dois aparelhos com conteúdo diferente (editados nos dois desde a última vez).
 * Serve para avisar quando a sincronização precisou escolher uma das versões.
 */
export type ColecaoSync = 'tasks' | 'events' | 'projects' | 'notes' | 'gastos' | 'metas'
/** um item editado nos dois aparelhos: as duas versões, para você escolher qual fica */
export interface Conflito { col: ColecaoSync; id: string; nome: string; deste: unknown; doOutro: unknown; ficou: 'deste' | 'doOutro' }
export function conflitos(local: Data, remote: Data): { n: number; nomes: string[]; itens: Conflito[] } {
  const itens: Conflito[] = []
  const sem = (x: object) => JSON.stringify({ ...x, editadoEm: undefined, updatedAt: undefined })
  const t = (x: object) => { const o = x as { title?: string; name?: string; nome?: string; desc?: string }; return o.title ?? o.name ?? o.nome ?? o.desc ?? 'item' }
  const quando = (x: object) => { const o = x as { editadoEm?: string; updatedAt?: string }; return o.editadoEm ?? o.updatedAt ?? '' }
  const ver = (col: ColecaoSync) => {
    const a = (local[col] ?? []) as { id: string }[], b = (remote[col] ?? []) as { id: string }[]
    const m = new Map(b.map(x => [x.id, x]))
    for (const x of a) { const r = m.get(x.id); if (r && r !== x && sem(r) !== sem(x)) itens.push({ col, id: x.id, nome: t(x), deste: x, doOutro: r, ficou: quando(r) > quando(x) ? 'doOutro' : 'deste' }) }
  }
  ;(['tasks', 'events', 'projects', 'notes', 'gastos', 'metas'] as const).forEach(ver)
  return { n: itens.length, nomes: itens.slice(0, 3).map(i => i.nome), itens: itens.slice(0, 50) }
}

/** troca a versão de um item pela outra (e carimba agora, para valer também nos outros aparelhos) */
export function usarVersao(d: Data, c: Conflito, qual: 'deste' | 'doOutro'): Data {
  const agora = new Date().toISOString(), v = { ...(c[qual] as object), editadoEm: agora, ...(c.col === 'notes' ? { updatedAt: agora } : {}) }
  const lista = ((d[c.col] ?? []) as { id: string }[]).map(x => x.id === c.id ? v : x)
  return { ...d, [c.col]: lista, updatedAt: agora } as Data
}
const avisar = (local: Data, remote: Data) => {
  const c = conflitos(local, remote)
  if (c.n && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('kairotec:sync-juntou', { detail: c }))
}

/** Busca a versão da nuvem. Devolve os dados a aplicar (ou nada, se o local já está em dia). */
export async function pullSync(local: Data): Promise<Data | undefined> {
  if (!syncConnected()) return
  const remote = await pullRaw(); if (!remote) return
  const base = get(K_BASE) ?? ''
  if (remote.updatedAt <= base || remote.updatedAt === local.updatedAt) return
  set(K_BASE, remote.updatedAt)
  if (local.updatedAt > base) { avisar(local, remote); return mergeData(local, remote) }
  return remote
}

/**
 * Envia os dados. Antes confere se outro aparelho enviou algo desde a última vez: se sim, junta as duas
 * versões (item a item) e envia o resultado, que é devolvido para o app usar. Assim um aparelho nunca
 * apaga o que o outro mandou.
 */
export async function pushSync(d: Data): Promise<Data | undefined> {
  if (!syncConnected()) return
  const base = get(K_BASE) ?? ''
  const remote = await pullRaw().catch(() => undefined)
  const juntar = !!remote && remote.updatedAt > base && remote.updatedAt !== d.updatedAt
  if (juntar) avisar(d, remote!)
  const out = juntar ? mergeData(d, remote!) : d
  await gh(`/gists/${get(K_GIST)}`, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: await pack(out) } } }) })
  set(K_BASE, out.updatedAt)
  return out === d ? undefined : out
}

// ---------------- código de pareamento (QR) ----------------
/** Gera o código que leva token + gist para outro aparelho. */
export function pairCode(): string | undefined {
  const t = get(K_TOKEN), g = get(K_GIST); if (!t || !g) return
  return 'KT1.' + btoa(JSON.stringify({ t, g })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
/** Lê um código de pareamento e conecta este aparelho. */
export function applyPairCode(code: string): boolean {
  const m = code.trim().match(/^KT1\.([\w-]+)$/); if (!m) return false
  try {
    const { t, g } = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))
    if (typeof t !== 'string' || typeof g !== 'string') return false
    set(K_TOKEN, t); set(K_GIST, g); set(K_BASE, ''); return true
  } catch { return false }
}
