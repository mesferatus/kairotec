/*
 * Visual da impressorinha (Recibo do dia): tema de cores, formato do papel e formato da impressora.
 * Vale para o recibo dentro do app, o widget do PC e o do Android (que recebe as cores já prontas, ver lib/widget.ts).
 * Sem escolha, tudo acompanha o tema do app.
 */
import type { Data, EstiloImpressora, FormaImpressora, PapelRecibo } from './types'
import { THEMES } from './temas'
import { glifoDoTema } from './temasRoupa'
import { contraste, mix, TEMA_PADRAO } from './tema'

export const PAPEIS: { id: PapelRecibo; nome: string }[] = [
  { id: 'serrilhado', nome: 'Serrilhado' }, { id: 'ondas', nome: 'Ondinhas' }, { id: 'nuvem', nome: 'Nuvem' }, { id: 'ticket', nome: 'Ingresso' },
  { id: 'pergaminho', nome: 'Pergaminho' }, { id: 'caderno', nome: 'Caderno' }, { id: 'quadriculado', nome: 'Quadriculado' },
]
export const FORMAS: { id: FormaImpressora; nome: string }[] = [
  { id: 'classica', nome: 'Clássica' }, { id: 'redonda', nome: 'Redondinha' }, { id: 'retro', nome: 'Retrô' }, { id: 'gatinho', nome: 'Gatinho' }, { id: 'nuvem', nome: 'Nuvem' },
]

/** papel e impressora que combinam com o tema (o resto usa serrilhado + clássica) */
const COMBINA: [PapelRecibo, FormaImpressora, string[]][] = [
  ['nuvem', 'nuvem', ['nuvem', 'ceu', 'algodao', 'anjo', 'fantasma', 'unicornio', 'chuva']],
  ['ondas', 'gatinho', ['gatinho', 'kitsune', 'bambu']],
  ['ondas', 'redonda', ['oceano', 'sereia', 'praia', 'lagoa', 'coral', 'morango', 'sakura', 'pessego', 'cereja', 'fada']],
  ['quadriculado', 'retro', ['arcade', 'neon', 'grafite', 'heroina', 'atelie']],
  ['pergaminho', 'retro', ['pirata', 'faroeste', 'viking', 'misterio', 'alquimia', 'dragao']],
  ['pergaminho', 'redonda', ['taro', 'oraculo', 'zodiaco', 'magia', 'bruxinha', 'bosque', 'fenix', 'eclipse', 'cristais', 'mariposa']],
  ['caderno', 'classica', ['escritorio', 'clinica', 'formatura', 'papel']],
  ['ticket', 'retro', ['show', 'festa', 'brasil', 'realeza', 'galaxia', 'espaco']],
]

export interface VisualImpressora {
  tema: string; papelForma: PapelRecibo; forma: FormaImpressora; glifo: string
  corpoA: string; corpoB: string; rotulo: string; papel: string; tinta: string; apagada: string; botao: string; botaoTinta: string
}

const legivel = (fundo: string) => contraste('#ffffff', fundo) >= contraste('#1d1712', fundo) ? '#ffffff' : '#1d1712'
/** escurece ou clareia o fundo até o texto ficar legível nele */
const ajusta = (fundo: string, texto: string, min = 4.6) => { let c = fundo; for (let i = 0; i < 20 && contraste(c, texto) < min; i++) c = mix(c, texto === '#ffffff' ? '#000000' : '#ffffff', .08); return c }

export function visualImpressora(s: Pick<Data['settings'], 'theme' | 'temaProprio' | 'impressora'>): VisualImpressora {
  const e: EstiloImpressora = s.impressora ?? {}
  const tema = e.tema && THEMES.some(t => t.id === e.tema) ? e.tema : s.theme
  const p = s.temaProprio ?? TEMA_PADRAO
  const c = tema === 'meu' ? [p.fundo, mix(p.fundo, p.destaque, .5), p.destaque] : (THEMES.find(t => t.id === tema) ?? THEMES[0]).c
  const claro = contraste(c[0], '#000000') > contraste(c[0], '#ffffff')
  const base = mix(c[1], '#ffffff', claro ? .3 : .12), rotulo = legivel(base)
  const corpoA = ajusta(base, rotulo), corpoB = ajusta(mix(c[1], claro ? '#ffffff' : '#000000', claro ? .15 : .25), rotulo)
  const combina = COMBINA.find(x => x[2].includes(tema))
  const papelForma = PAPEIS.find(x => x.id === e.papel)?.id ?? combina?.[0] ?? 'serrilhado'
  const papel = mix(papelForma === 'pergaminho' ? '#f6e6c4' : '#fffdf7', c[2], .06)
  const tinta = mix('#1d1712', c[1], .18), botao = c[2]
  return {
    tema, papelForma, forma: FORMAS.find(x => x.id === e.forma)?.id ?? combina?.[1] ?? 'classica', glifo: glifoDoTema(tema),
    corpoA, corpoB, rotulo, papel, tinta: contraste(tinta, papel) >= 7 ? tinta : '#1d1712', apagada: ajustaTinta(mix(tinta, papel, .35), papel),
    botao: ajusta(botao, legivel(botao)), botaoTinta: legivel(botao),
  }
}
const ajustaTinta = (t: string, papel: string) => { let c = t; for (let i = 0; i < 20 && contraste(c, papel) < 4.6; i++) c = mix(c, '#000000', .08); return c }

export const varsImpressora = (v: VisualImpressora): Record<string, string> => ({
  '--im-a': v.corpoA, '--im-b': v.corpoB, '--im-r': v.rotulo, '--im-p': v.papel, '--im-t': v.tinta, '--im-f': v.apagada, '--im-bt': v.botao, '--im-bi': v.botaoTinta,
})
export const linhaSep = (glifo: string) => `- - - - - - - ${glifo} - - - - - - -`
