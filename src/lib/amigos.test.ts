import { describe, expect, it } from 'vitest'
import { amigoDoDia, pascoa } from './amigos'

describe('amigos da Kai', () => {
  it('páscoa', () => { expect(pascoa(2026).toDateString()).toBe(new Date(2026, 3, 5).toDateString()); expect(pascoa(2027).toDateString()).toBe(new Date(2027, 2, 28).toDateString()) })
  it('datas', () => {
    expect(amigoDoDia(new Date(2026, 11, 24))?.icone).toBe('🦌')
    expect(amigoDoDia(new Date(2026, 3, 5))?.icone).toBe('🐰')
    expect(amigoDoDia(new Date(2026, 1, 17))?.icone).toBe('🎭')
    expect(amigoDoDia(new Date(2026, 4, 5), '05-05')?.icone).toBe('🎂')
    expect(amigoDoDia(new Date(2026, 7, 5))).toBeUndefined()
  })
})
