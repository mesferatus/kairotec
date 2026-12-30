import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { KAI_LEVELS, itensVisiveis, kaiLevel, lugaresLivres, roupaVenceTema } from '../lib/niveis'
import { DO_TEMA, TEMAS_ROUPA, aoTrocarTema, roupaDaKai, roupaDoTema, soltarRoupaPresa } from '../lib/temasRoupa'
import { THEMES, LIGHT, temaExiste } from '../lib/temas'
import { OUTFITS } from '../lib/wellbeing'
import { DOODLES } from '../lib/art'
import { filete, ornato, simboloDoTema, temEnfeite, truqueDoTema } from '../lib/ornatos'
import { TRUQUES, ehTruque, truquePedido } from '../lib/truques'
import { TOTAL_SEGREDOS, fogueteDoTema, pedeSegredo, segredoDoTema, temSegredo } from '../lib/segredos'
import { runIntent } from '../lib/kai'
import type { Data } from '../lib/types'

const css = readFileSync('src/index.css', 'utf8'), desenhos = readFileSync('src/components/KaiRoupas.tsx', 'utf8')

describe('fantasias e temas da Kai', () => {
  it('cada fantasia tem nome, desenho, cores no CSS e desenho de fundo', () => {
    const f = TEMAS_ROUPA.filter(t => t.fantasia || t.mistico)
    expect(f).toHaveLength(32)
    for (const t of f) {
      expect(OUTFITS[t.roupa], t.roupa).toBeTruthy()
      expect(desenhos, t.roupa).toContain(`case '${t.roupa}':`)
      const bloco = css.split(`[data-theme="${t.id}"] {`)[1]?.split('}')[0]
      expect(bloco, t.id).toContain(`--bg: ${t.c[0]}`)
      expect(bloco, t.id).toContain(`color-scheme: ${t.dark ? 'dark' : 'light'}`)
      expect(DOODLES[t.id], t.id).toBeTruthy()
      expect(LIGHT.includes(t.id)).toBe(!t.dark)
      expect(roupaDoTema(t.id)).toBe(t.roupa)
    }
  })
  it('todo tema tem mandala, símbolo, fundo e truque; só o alto contraste fica limpo', () => {
    expect(THEMES.filter(t => !temEnfeite(t.id)).map(t => t.id)).toEqual(['contraste']); expect(temEnfeite('meu')).toBe(false)
    for (const t of THEMES.filter(x => temEnfeite(x.id))) {
      expect(ehTruque(truqueDoTema(t.id)), t.id).toBe(true); expect(DOODLES[t.id], t.id).toBeTruthy(); expect(filete(t.id), t.id).toContain('svg')
      for (const x of [decodeURIComponent(ornato(t.id)), simboloDoTema(t.id)]) expect(x, t.id).not.toMatch(/undefined|NaN/)
    }
    expect(new Set(THEMES.map(t => ornato(t.id))).size).toBeGreaterThanOrEqual(THEMES.length - 1)
    for (const t of TEMAS_ROUPA.filter(x => x.mistico)) expect(t.glifo, t.id).toBeTruthy()
    for (const t of TRUQUES) expect(THEMES.some(x => truqueDoTema(x.id) === t.id), t.id).toBe(true)
  })
  it('não repete tema nem roupa', () => {
    expect(new Set(THEMES.map(t => t.id)).size).toBe(THEMES.length)
    expect(new Set(TEMAS_ROUPA.map(t => t.roupa)).size).toBe(TEMAS_ROUPA.length)
  })
  it('a Kai troca para os temas novos pela conversa (chuva não vira uva)', () => {
    const d = { tasks: [], events: [], notes: [], projects: [], settings: {} } as unknown as Data
    expect(runIntent('tema', d, 'muda o tema para chuva').tema).toBe('chuva')
    expect(runIntent('tema', d, 'muda o tema para uva').tema).toBe('uva')
    expect(runIntent('tema', d, 'muda o tema para sereia').tema).toBe('sereia')
    for (const [f, id] of [['tarô', 'taro'], ['dragão', 'dragao'], ['fênix', 'fenix'], ['oráculo', 'oraculo'], ['bosque encantado', 'bosque'], ['zodíaco', 'zodiaco'], ['raposa', 'kitsune'], ['mariposa lunar', 'mariposa'], ['fantasminha', 'fantasma']]) expect(runIntent('tema', d, `muda o tema para ${f}`).tema, f).toBe(id)
  })
  it('reabrir o app mantém o tema escolhido; só troca se ele não existe', () => {
    for (const t of THEMES) expect(temaExiste(t.id)).toBe(true)
    expect(temaExiste('meu')).toBe(true); expect(temaExiste('sumiu')).toBe(false)
  })
})

describe('truques da Kai', () => {
  it('entende o pedido na conversa', () => {
    for (const [f, id] of [['Kai, voa de vassoura!', 'vassoura'], ['mostra a bola de cristal', 'bola'], ['levita', 'levita'], ['faz um feitiço', 'feitico'], ['bebe uma poção', 'pocao'], ['vira fantasma', 'some'], ['abre as cartas', 'cartas'], ['se teletransporta', 'teleporta'], ['faz um pedido', 'desejo'], ['vira três', 'gemeas'], ['renasce', 'renasce'], ['chama as borboletas', 'borboletas'], ['faz malabares', 'malabares'], ['faz uma bolha gigante', 'bolha'], ['vira planeta', 'orbita'], ['chama o raio', 'raio'], ['Kai, surfa!', 'surfe'], ['floresce', 'floresce'], ['faz fogos de artifício', 'fogos'], ['faz um arco-íris', 'arcoiris'], ['voa de aviãozinho', 'aviao'], ['mostra a caixa surpresa', 'surpresa'], ['equilibra', 'equilibra'], ['faz chuva mágica', 'chuvinha']]) expect(truquePedido(f)?.id, f).toBe(id)
    for (const f of ['faz um truque', 'Faz uma mágica, Kai!', 'faz outro truque', 'me mostra um truque']) expect(truquePedido(f, () => 0), f).toBe(TRUQUES[0])
  })
  it('não confunde com tarefa, tema ou pergunta', () => {
    for (const f of ['comprar vassoura amanhã', 'muda o tema para magia', 'faz um pedido de compra para o fornecedor sexta', 'faz um pedido de compra', 'faz um relatório', 'cria tarefa levitar a caixa', 'tira as cartas do correio segunda', 'faz o truque da planilha sexta', 'equilibra o estoque', 'comprar caixa surpresa', 'faz o pedido dos fogos de artifício sexta', 'comprar aviãozinho'])
      expect(truquePedido(f), f).toBeUndefined()
  })
})

describe('segredo e foguete de cada tema', () => {
  it('todo tema tem um segredo só dele, com recado curto', () => {
    const t = THEMES.filter(x => temEnfeite(x.id)).map(x => x.id)
    expect(t.filter(x => !temSegredo(x))).toEqual([]); expect(TOTAL_SEGREDOS).toBe(t.length)
    expect(new Set(t.map(x => segredoDoTema(x).nome)).size).toBe(t.length); expect(new Set(t.map(x => segredoDoTema(x).frase)).size).toBe(t.length)
    for (const x of t) expect(segredoDoTema(x).frase.length, x).toBeLessThan(45)
    expect(segredoDoTema('contraste').nome).toBe(segredoDoTema('meu').nome) // sem tema próprio ela também tem um
    expect(new Set(t.map(x => `${simboloDoTema(x)}${fogueteDoTema(x).casco}${fogueteDoTema(x).jato}`)).size).toBe(t.length)
  })
  it('entende o pedido e não confunde com tarefa', () => {
    for (const f of ['truque secreto', 'Kai, faz o truque secreto!', 'me mostra seu segredo', 'qual é o segredo deste tema?', 'faz o truque secreto do tema']) expect(pedeSegredo(f), f).toBe(true)
    for (const f of ['faz um truque', 'guardar segredo do cliente', 'mostra o segredo do cofre', 'tarefa secreta sexta']) expect(pedeSegredo(f), f).toBe(false)
  })
})

describe('níveis da Kai', () => {
  it('sobem em ordem e param no último', () => {
    const xs = KAI_LEVELS.map(l => l.xp)
    expect(xs).toEqual([...xs].sort((a, b) => a - b)); expect(KAI_LEVELS).toHaveLength(20)
    expect(kaiLevel(0).n).toBe(1); expect(kaiLevel(400).n).toBe(6); expect(kaiLevel(649).n).toBe(6); expect(kaiLevel(650).n).toBe(7)
    expect(kaiLevel(99999)).toMatchObject({ n: 20, pct: 100, next: undefined })
  })
  it('cada acessório liga e desliga; o antigo volta quando o novo sai', () => {
    expect([...itensVisiveis(1)]).toEqual([])
    expect([...itensVisiveis(4)]).toEqual(['lacinho', 'cachecol', 'oculos'])
    expect([...itensVisiveis(4, ['lacinho'])]).toEqual(['cachecol', 'oculos'])
    expect(itensVisiveis(5).has('lacinho')).toBe(false)
    expect(itensVisiveis(5, ['coroa']).has('lacinho')).toBe(true)
    expect(itensVisiveis(16, KAI_LEVELS.map(l => l.id)).size).toBe(0)
    expect([...itensVisiveis(1, [], ['varinha'])]).toEqual(['varinha'])
    expect(itensVisiveis(16, ['varinha']).has('varinha')).toBe(false)
    expect(new Set(KAI_LEVELS.map(l => l.id)).size).toBe(KAI_LEVELS.length)
  })
  it('a roupa escolhida vence o enfeite do tema só quando disputam o lugar', () => {
    expect(roupaVenceTema('limao', 'gatinho')).toBe(true); expect(roupaVenceTema('neon', 'oculos')).toBe(true)
    expect(roupaVenceTema('limao', 'oculos')).toBe(false); expect(roupaVenceTema('limao', 'gravata')).toBe(false); expect(roupaVenceTema('limao')).toBe(false)
  })
  it('acessório de nível dá lugar à roupa que ocupa o mesmo lugar', () => {
    expect(lugaresLivres('pirata')).toEqual({ cabeca: false, rosto: false, pescoco: true, costas: true })
    expect(lugaresLivres()).toEqual({ cabeca: true, rosto: true, pescoco: true, costas: true })
  })
})

describe('a roupa não fica presa ao trocar de tema', () => {
  it('trocar de tema tira o gatinho; a roupa posta depois vale', () => {
    let s: { theme: string; kaiOutfit?: string } = { theme: 'gatinho', kaiOutfit: 'gatinho' }
    s = { ...s, ...aoTrocarTema(s, { theme: 'lavanda' }) }
    expect(s.kaiOutfit).toBe(DO_TEMA); expect(roupaDaKai(s.theme, s.kaiOutfit)).toBeUndefined()
    s = { ...s, ...aoTrocarTema(s, { theme: 'pirata' }) }; expect(roupaDaKai(s.theme, s.kaiOutfit)).toBe('pirata')
    s = { ...s, ...aoTrocarTema(s, { kaiOutfit: 'fada' }) }; expect(roupaDaKai(s.theme, s.kaiOutfit)).toBe('fada')
  })
  it('a troca automática de dia e noite mantém a roupa', () => {
    expect(aoTrocarTema({ kaiOutfit: 'fada' }, { theme: 'kai', kaiOutfit: 'fada' }).kaiOutfit).toBe('fada')
  })
  it('sem roupa vale em tema de fantasia, e a da estação só entra sozinha onde não há enfeite', () => {
    expect(roupaDaKai('pirata', 'nenhuma')).toBeUndefined(); expect(roupaDaKai('kai', 'natal', true)).toBe('natal')
    expect(roupaDaKai('lavanda', 'natal', true)).toBeUndefined(); expect(roupaDaKai('pirata', 'natal', true)).toBe('pirata')
  })
  it('quem já estava com a roupa presa é solto uma vez só', () => {
    const s = soltarRoupaPresa({ theme: 'lavanda', kaiOutfit: 'gatinho' }); expect(s.kaiOutfit).toBe(DO_TEMA)
    expect(soltarRoupaPresa({ ...s, kaiOutfit: 'gatinho' }).kaiOutfit).toBe('gatinho')
    expect(soltarRoupaPresa({ theme: 'lavanda', kaiOutfit: 'nenhuma' }).kaiOutfit).toBe('nenhuma')
  })
})
