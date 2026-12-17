import { describe, it, expect, beforeEach } from 'vitest'
import { lerSegredo, gravarSegredo, iniciarSegredos, __zerarSegredos } from '../lib/segredo'

const store: Record<string, string> = {}
const espera = () => new Promise(r => setTimeout(r, 20))
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k]
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v) }, removeItem: k => { delete store[k] }, key: i => Object.keys(store)[i] ?? null, get length() { return Object.keys(store).length } } as Storage
  ;(globalThis as { window?: unknown }).window = {}
  __zerarSegredos()
})
const novaChave = () => crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])

describe('segredo', () => {
  it('sem cifra disponível guarda como antes', () => {
    gravarSegredo('k', 'abc'); expect(store.k).toBe('abc'); expect(lerSegredo('k')).toBe('abc')
    gravarSegredo('k', ''); expect(store.k).toBeUndefined()
  })
  it('no app de PC cifra e migra valores antigos', () => {
    ;(globalThis as { window?: unknown }).window = { kairotecDesktop: { cifrar: (t: string) => btoa('X' + t), decifrar: (b: string) => atob(b).slice(1) } }
    store.velho = 'ghp_123'
    expect(lerSegredo('velho')).toBe('ghp_123')
    expect(store.velho.startsWith('ss1:')).toBe(true)
    expect(store.velho).not.toContain('ghp_123')
    expect(lerSegredo('velho')).toBe('ghp_123')
  })
  it('no navegador cifra com a chave do aparelho e decifra ao abrir de novo', async () => {
    const k = await novaChave()
    await iniciarSegredos(k)
    gravarSegredo('tok', 'ghp_segredo'); await espera()
    expect(store.tok.startsWith('wc1:')).toBe(true)
    expect(store.tok).not.toContain('ghp_segredo')
    __zerarSegredos()
    expect(lerSegredo('tok')).toBeNull() // sem a chave não lê
    await iniciarSegredos(k)
    expect(lerSegredo('tok')).toBe('ghp_segredo')
  })
  it('no navegador migra texto puro antigo', async () => {
    store.velho = 'ghp_123'
    await iniciarSegredos(await novaChave())
    expect(lerSegredo('velho')).toBe('ghp_123'); await espera()
    expect(store.velho.startsWith('wc1:')).toBe(true)
  })
  it('apagar logo depois de gravar não ressuscita o valor', async () => {
    await iniciarSegredos(await novaChave())
    gravarSegredo('x', 'a'); gravarSegredo('x', ''); await espera()
    expect(store.x).toBeUndefined(); expect(lerSegredo('x')).toBeNull()
  })
})
