import { describe, expect, it } from 'vitest'
import { lerAviso, tempoAviso, TITULO_KAI } from '../lib/avisoTela'
import { TRACOS } from '../lib/icones'

describe('avisos na tela', () => {
  it('separa o emoji do texto e escolhe o tom', () => {
    expect(lerAviso('📎 Anexado')).toEqual({ texto: 'Anexado', tom: 'ok', icone: 'paperclip' })
    expect(lerAviso('Concluída ✓')).toEqual({ texto: 'Concluída', tom: 'ok', icone: 'check' })
    expect(lerAviso('Desfeito ↶')).toEqual({ texto: 'Desfeito', tom: 'ok', icone: 'check' })
    expect(lerAviso('Não consegui copiar')).toMatchObject({ tom: 'erro', icone: 'triangle-alert' })
    expect(lerAviso('Nada para desfazer')).toMatchObject({ tom: 'neutro', icone: 'info' })
    expect(lerAviso('😮 Dia cheio')).toMatchObject({ texto: 'Dia cheio', emoji: '😮' })
  })
  it('não mexe em emoji no meio nem em número no começo', () => {
    expect(lerAviso('Pomodoro 2 concluído 🍅 · pausa de 5 min').texto).toBe('Pomodoro 2 concluído 🍅 · pausa de 5 min')
    expect(lerAviso('3 tarefas importadas · Ctrl+Z desfaz').texto).toBe('3 tarefas importadas · Ctrl+Z desfaz')
  })
  it('fala da Kai fica como ela escreveu, com o ícone do assunto', () => {
    expect(lerAviso('Dá para adiantar “X” 💪', TITULO_KAI.brecha)).toEqual({ texto: 'Dá para adiantar “X” 💪', tom: 'neutro', icone: 'clock' })
    for (const { icone } of Object.values(TITULO_KAI)) expect(TRACOS[icone]).toBeTruthy()
  })
  it('texto longo ou com botão fica mais tempo', () => {
    expect(tempoAviso('Feito', false)).toBe(3500)
    expect(tempoAviso('Feito', true)).toBe(8000)
    expect(tempoAviso('x'.repeat(500), true)).toBe(16000)
  })
})
