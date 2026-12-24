import { describe, it, expect } from 'vitest'
import { ITENS_LOJA, itemEmUso, type CategoriaLoja } from './loja'
import type { Data } from './types'

const usando = (cat: CategoriaLoja, id: string) => itemEmUso({ tasks: [], settings: { lojaUso: { [cat]: id } } } as unknown as Data, cat)

describe('lojinha da Kai', () => {
  it('qualquer item pode ser usado sem comprar nada', () => { for (const i of ITENS_LOJA) expect(usando(i.cat, i.id)?.id).toBe(i.id) })
  it('sem escolha ou com item desconhecido, não usa nada', () => {
    expect(itemEmUso({ tasks: [], settings: {} } as unknown as Data, 'pet')).toBeUndefined()
    expect(usando('pet', 'pet-sumiu')).toBeUndefined()
  })
})
