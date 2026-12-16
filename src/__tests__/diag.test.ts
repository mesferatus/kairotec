import { describe, it, expect, beforeEach } from 'vitest'
import { logErro, lerErros, limparErros } from '../lib/diag'

beforeEach(() => {
  const store: Record<string, string> = {}
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v) }, removeItem: k => { delete store[k] } } as Storage
})

describe('registro de erros', () => {
  it('guarda, junta repetições seguidas e limita a 50', () => {
    logErro('Excel', new Error('planilha aberta'))
    logErro('Excel', new Error('planilha aberta'))
    expect(lerErros()).toHaveLength(1)
    expect(lerErros()[0]).toMatchObject({ onde: 'Excel' })
    for (let i = 0; i < 60; i++) logErro('x', `erro ${i}`)
    expect(lerErros()).toHaveLength(50)
    expect(lerErros()[49].m).toBe('erro 59')
    limparErros(); expect(lerErros()).toEqual([])
  })
})
