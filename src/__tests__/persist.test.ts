import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Data } from '../lib/types'

// IndexedDB falso em memória
const idb = new Map<string, unknown>()
let idbFails = false
vi.mock('../lib/idb', () => ({
  kvGet: async (k: string) => idb.get(k),
  kvSet: async (k: string, v: unknown) => { if (idbFails) throw new Error('disco cheio'); idb.set(k, v) },
  kvDel: async (k: string) => { idb.delete(k) },
}))

const { saveData, newest, isQuotaError, nearlyFull, KEY, IDB_ONLY, readIdb } = await import('../lib/persist')

const quota = () => Object.assign(new Error('cheio'), { name: 'QuotaExceededError' })
function fakeStorage(limit = Infinity) {
  const m = new Map<string, string>()
  return {
    m,
    setItem: (k: string, v: string) => { if (v.length > limit) throw quota(); m.set(k, v) },
    removeItem: (k: string) => { m.delete(k) },
  }
}
const data = (updatedAt: string, extra = '') => ({ version: 1, updatedAt, tasks: [], events: [], notes: [{ id: 'n', title: extra }], projects: [], settings: {} }) as unknown as Data

beforeEach(() => { idb.clear(); idbFails = false })

describe('persist', () => {
  it('grava nas duas cópias quando cabe', async () => {
    const s = fakeStorage()
    const r = await saveData(data('1'), s)
    expect(r).toMatchObject({ local: true, idb: true, full: false })
    expect(s.m.get(KEY)).toBe(await readIdb())
  })

  it('localStorage cheio: guarda no IndexedDB, apaga a cópia velha e marca', async () => {
    const s = fakeStorage(200)
    await saveData(data('1'), s)
    expect(s.m.has(KEY)).toBe(true)
    const r = await saveData(data('2', 'x'.repeat(500)), s)
    expect(r).toMatchObject({ local: false, idb: true, full: true })
    expect(s.m.has(KEY)).toBe(false)
    expect(s.m.get(IDB_ONLY)).toBe('1')
    expect(JSON.parse((await readIdb())!).updatedAt).toBe('2')
    // voltou a caber: tira a marca
    await saveData(data('3'), s)
    expect(s.m.has(IDB_ONLY)).toBe(false)
  })

  it('não apaga a cópia velha se o IndexedDB também falhar', async () => {
    const s = fakeStorage(200)
    await saveData(data('1'), s)
    idbFails = true
    const r = await saveData(data('2', 'x'.repeat(500)), s)
    expect(r.error).toBeTruthy()
    expect(s.m.has(KEY)).toBe(true)
  })

  it('grava só a última versão quando várias chegam juntas', async () => {
    const s = fakeStorage()
    await Promise.all([saveData(data('1'), s), saveData(data('2'), s), saveData(data('3'), s)])
    expect(JSON.parse((await readIdb())!).updatedAt).toBe('3')
  })

  it('escolhe a cópia mais recente', () => {
    const a = data('2026-01-02'), b = data('2026-01-03')
    expect(newest(a, b)).toBe(b)
    expect(newest(b, a)).toBe(b)
    expect(newest(a, null)).toBe(a)
    expect(newest(undefined, b)).toBe(b)
  })

  it('reconhece erro de cota e espaço quase cheio', () => {
    expect(isQuotaError(quota())).toBe(true)
    expect(isQuotaError({ code: 22 })).toBe(true)
    expect(isQuotaError(new Error('outro'))).toBe(false)
    expect(nearlyFull({ usage: 90, quota: 100 })).toBe(true)
    expect(nearlyFull({ usage: 10, quota: 100 })).toBe(false)
    expect(nearlyFull(null)).toBe(false)
  })
})
