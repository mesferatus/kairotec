import { describe, it, expect } from 'vitest'
import { chunksOf, keywordSearch, hitsContext } from '../lib/rag'
import { parseReply, cleanActions } from '../lib/llm'
import type { Data, Note } from '../lib/types'

const n = (id: string, title: string, body: string) => ({ id, title, body, tags: [], updatedAt: '2026-12-01' }) as unknown as Note
const notes = [
  n('a', 'Reunião fornecedor Alfa', 'Ficou decidido que o fornecedor Alfa entrega o lote de embalagens até dia 20. Multa de 2% por atraso.'),
  n('b', 'Receita de bolo', 'Farinha, ovos, açúcar e chocolate.'),
  n('c', 'Inventário dezembro', 'Contagem do estoque de matéria-prima no galpão 3, divergência de 4% nas embalagens.'),
  { ...n('d', 'Segredo', 'senha do banco'), locked: true } as Note,
]
describe('RAG nas notas', () => {
  it('acha o trecho certo por palavras', () => {
    const h = keywordSearch(chunksOf(notes), 'o que foi decidido com o fornecedor alfa?')
    expect(h[0].noteId).toBe('a')
  })
  it('tolera variações (embalagem/embalagens) e ranqueia', () => {
    const h = keywordSearch(chunksOf(notes), 'divergência embalagem estoque')
    expect(h[0].noteId).toBe('c')
  })
  it('não lê páginas trancadas', () => { expect(chunksOf(notes).some(c => c.noteId === 'd')).toBe(false) })
  it('monta o contexto com títulos', () => { expect(hitsContext(keywordSearch(chunksOf(notes), 'bolo chocolate'))).toContain('Receita de bolo') })
})
describe('saída estruturada', () => {
  const d = { tasks: [{ id: 'tsk123456', title: 'Relatório', status: 'todo' }] } as unknown as Data
  it('lê JSON {resposta, acoes}', () => {
    const r = parseReply('{"resposta":"Feito!","acoes":[{"tipo":"concluir","id":"tsk123"},{"tipo":"criar_tarefa"}]}', d)
    expect(r.texto).toBe('Feito!'); expect(r.acoes).toEqual([{ tipo: 'concluir', id: 'tsk123456' }])
  })
  it('descarta ações sem campos obrigatórios ou com tarefa inexistente', () => {
    expect(cleanActions([{ tipo: 'mover_prazo', id: 'zzz', prazo: '2026-12-20' }, { tipo: 'lembrete', texto: 'x', at: 'ontem' }, { tipo: 'criar_nota', titulo: 'N' }], d)).toEqual([{ tipo: 'criar_nota', titulo: 'N', conteudo: '' }])
  })
})
