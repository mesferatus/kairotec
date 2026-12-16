import { describe, it, expect, beforeEach } from 'vitest'
import { lerSegredo, gravarSegredo } from '../lib/segredo'

const store: Record<string, string> = {}
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k]
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v) }, removeItem: k => { delete store[k] } } as Storage
  ;(globalThis as { window?: unknown }).window = {}
})

describe('segredo', () => {
  it('no navegador guarda como antes', () => {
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
})
