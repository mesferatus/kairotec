import { describe, it, expect } from 'vitest'
import { cifrar, decifrar, cifrarCom } from './cofre'

describe('cofre', () => {
  it('cifra e decifra com a senha certa', async () => {
    const { cofre, chave } = await cifrar('segredo da página', '1234')
    expect(cofre.dados).not.toContain('segredo')
    expect((await decifrar(cofre, '1234')).texto).toBe('segredo da página')
    const c2 = await cifrarCom(chave, cofre.sal, 'editado')
    expect((await decifrar(c2, '1234')).texto).toBe('editado')
  })
  it('recusa senha errada', async () => {
    const { cofre } = await cifrar('x', 'certa')
    await expect(decifrar(cofre, 'errada')).rejects.toBeTruthy()
  })
})
