/*
 * A conversa com a Kai (caixa do chat). Usada na tela da Kai e na conversa flutuante (canto da tela / Ctrl+Alt+J).
 * As duas leem a mesma conversa, guardada no aparelho (lib/kaiConversa).
 */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { styleReply, personaReply, sentimento } from '../lib/texto'
import { erroAmigavel, logErro } from '../lib/diag'
import { chunksOf, keywordSearch } from '../lib/rag'
import { diarioComoNotas } from '../lib/diario'
import { aquecerCerebro, askLlm, oQueUsou, factFrom, llmMode, webgpuOk, pcBrain, resumirConversa, setLlm } from '../lib/llm'
import { useStore } from '../lib/store'
import { play } from '../lib/sound'
import { nomeDaMusica } from '../lib/musicas'
import { Btn, Icon, spring } from './ui'
import { applyActions, describe } from '../lib/ai'
import { KaiBuddy, KaiFace, kaiDo, kaiLevel, type KaiAct, type Mood } from './Kai'
import { Markdown } from './Markdown'
import { speak, stopSpeaking, whenSilent } from '../lib/speech'
import { styleProfile } from '../lib/plano'
import { INTENTS, kai, norm, runIntent, type KaiReply } from '../lib/kai'
import { pegarPendente, pegarArquivo, resumoSimples, useConversa, type Msg } from '../lib/kaiConversa'
import { lerAnexo, type Anexo } from '../lib/anexo'
import { requestNote } from '../lib/nav'
import { duplicadas, frequentes, pautaDoProjeto, resumoLocal, tarefasDaAta } from '../lib/kaiextras'
import { Ic } from './Ic'
import { TRUQUES, truquePedido } from '../lib/truques'
import { abrirCarta, cartaDoDia, pedeCarta } from '../lib/carta'
import { comIcones } from '../lib/comIcones'

/** Toque na Kai dentro da conversa: um gesto surpresa. */
const BRINCAR: KaiAct[] = ['hop', 'spin', 'jelly', 'heart', 'flip', 'wiggle', 'tada', 'boop', 'bow', 'roll', 'sing', 'peek', ...TRUQUES.map(t => t.id)]
/** Sugestões embaixo da caixa: mudam com a hora do dia (e sexta à tarde tem revisão). */
const chipsDaHora = (agora = new Date()) => {
  const h = agora.getHours(), sexta = agora.getDay() === 5
  if (h < 11) return ['Planeja meu dia', 'O que tenho hoje?', 'Por onde eu começo?', 'O que está atrasado?', 'Me lembra de beber água em 1 hora', 'Planeja minha semana']
  if (h < 14) return ['O que falta hoje?', 'Por onde eu começo?', 'Tem algo em risco?', 'O que tenho amanhã?', 'Quero focar 25 minutos']
  if (h < 18) return [...(sexta ? ['Faz minha revisão da semana', 'Gera o relatório semanal'] : []), 'O que está atrasado?', 'Resumo pro gestor', 'Como estou indo?', 'O que tenho amanhã?', 'Quero focar 25 minutos']
  return ['Fala como foi meu dia', 'O que tenho amanhã?', 'Como estou indo?', 'Planeja minha semana']
}

export function KaiChat({ compacto = false, onConfig, onRecibo, onFechar, onExpandir }: { compacto?: boolean; onConfig?: () => void; onRecibo?: () => void; onFechar?: () => void; onExpandir?: () => void }) {
  const { data, replaceAll, setSettings, toast, startTimer, upsertNote } = useStore()
  const [msgs, setMsgs] = useConversa()
  const [input, setInput] = useState(() => { try { const d = localStorage.getItem('kairotec:kai-draft'); if (d) { localStorage.removeItem('kairotec:kai-draft'); return d } } catch { /* ignore */ } return '' })
  const [typing, setTyping] = useState(false)
  const [prog, setProg] = useState('')
  const [mood, setMood] = useState<Mood>('happy')
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const caixa = useRef<HTMLDivElement>(null)
  // conversa contínua por voz: ouve → responde falando → volta a ouvir, sem tocar em nada
  const [conv, setConv] = useState(false), [ouvindo, setOuvindo] = useState('')
  const entrada = useRef<HTMLInputElement>(null)
  const convRef = useRef(false), stopEar = useRef<(() => void) | undefined>()
  const escutar = async () => {
    if (!convRef.current) return
    const { listen, voiceError } = await import('../lib/voice')
    let txt = '', timer: ReturnType<typeof setTimeout> | undefined
    setOuvindo('…')
    stopEar.current = listen((fin, inter) => {
      if (fin) txt += fin + ' '
      setOuvindo((txt + inter).trim() || '…')
      clearTimeout(timer)
      // 1,4 s de silêncio = terminou de falar
      timer = setTimeout(() => { const f = txt.trim(); if (!f) return; stopEar.current?.(); stopEar.current = undefined; setOuvindo('')
        if (/^(tchau|parar?|para de ouvir|encerrar|chega)\b/i.test(f)) { pararConversa(); speak('Até já! 💛', voz === 'off' ? 'navegador' : voz, data.settings.kaiVozId); return }
        ask(f) }, 1400)
    }, err => { if (err && convRef.current) { const m = voiceError(err); if (m) toast(m); pararConversa() } })
  }
  const pararConversa = () => { convRef.current = false; setConv(false); setOuvindo(''); stopEar.current?.(); stopEar.current = undefined; stopSpeaking() }
  const comecarConversa = () => { convRef.current = true; setConv(true); play('pop'); speak('Tô ouvindo! Pode falar.', voz === 'off' ? 'navegador' : voz, data.settings.kaiVozId).then(() => whenSilent()).then(escutar) }
  useEffect(() => () => { convRef.current = false; stopEar.current?.() }, [])
  useEffect(() => {
    const last = msgs[msgs.length - 1]
    if (!conv || typing || last?.role !== 'assistant' || stopEar.current) return
    whenSilent().then(() => { if (convRef.current && !stopEar.current) escutar() })
  }, [msgs, typing, conv]) // eslint-disable-line react-hooks/exhaustive-deps
  const lastMiss = useRef<string | null>(null) // última frase que ela não entendeu
  const taught = data.settings.kai ?? []
  /** frases que ela aprendeu sozinha (você aprovou a resposta) — pesam menos que as ensinadas */
  const auto = data.settings.kaiAuto ?? []
  const stats = data.settings.kaiStats ?? { ok: 0, erro: 0 }
  const memory = [...taught, ...auto.map(a => ({ ...a, peso: 1 }))]
  const xp = data.settings.kaiXp ?? 0
  const lv = kaiLevel(xp)
  const voz = data.settings.kaiVoz ?? 'off'
  useEffect(() => () => stopSpeaking(), [])

  // rola só a caixa das mensagens (rolar a página inteira fazia a tela pular); ao abrir, já começa no fim
  const abriu = useRef(false)
  useEffect(() => { const el = caixa.current; if (!el) return; el.scrollTo({ top: el.scrollHeight, behavior: abriu.current ? 'smooth' : 'instant' }); abriu.current = true }, [msgs, typing])
  // conversa comprida: desenha só o fim dela (o resto aparece no botão)
  const [quantas, setQuantas] = useState(30)
  const pulo = Math.max(0, msgs.length - quantas)

  // XP: cada ajuda deixa a Kai mais esperta (e com acessórios novos)
  const gain = (n: number, extra: Partial<typeof data.settings> = {}) => {
    const before = kaiLevel(xp).n, after = kaiLevel(xp + n)
    setSettings({ ...extra, kaiXp: xp + n })
    if (after.n > before) { play('chime'); toast(`🎉 A Kai subiu para o nível ${after.n}: ${after.name}! Ganhou ${after.item}.`); setMood('wow'); navigator.vibrate?.([20, 40, 20]) }
  }

  const push = (m: Msg) => setMsgs(all => { if (m.acoes?.length) setChecked(c => ({ ...c, ...Object.fromEntries(m.acoes!.map((_, i) => [`${all.length}:${i}`, true])) })); return [...all, m] })
  const answer = (r: KaiReply, pergunta: string) => {
    if (r.tema) setSettings({ theme: r.tema })
    if (r.recibo) setTimeout(() => onRecibo?.(), 600)
    if (r.jogo) setTimeout(() => window.dispatchEvent(new Event('kairotec:jogo')), 600)
    if (r.ajuda !== undefined) setTimeout(() => window.dispatchEvent(new CustomEvent('kairotec:ajuda', { detail: r.ajuda })), 700)
    if (r.foco) { const t = data.tasks.filter(x => x.status !== 'done').sort((a, b) => ({ alta: 0, media: 1, baixa: 2 }[a.priority] - { alta: 0, media: 1, baixa: 2 }[b.priority]) || (a.due ?? '9').localeCompare(b.due ?? '9'))[0]; if (t) setTimeout(() => startTimer(t.id, 'pomodoro'), 500) }
    if (r.intent === 'reuniao') setTimeout(() => window.dispatchEvent(new CustomEvent('kairotec:meeting', { detail: { title: r.reuniao } })), 600)
    setTyping(true); setMood('think')
    const sent = sentimento(pergunta)
    setTimeout(() => { setTyping(false); setMood(r.naoEntendi ? 'wow' : sent ?? 'happy'); if (r.naoEntendi) kaiDo('shake'); else if (sent === 'love') kaiDo('heart'); else if (r.acoes?.length) kaiDo('bounce'); push({ role: 'assistant', content: personaReply(styleReply(r.texto, estilo), data.settings.kaiPersona), acoes: r.acoes, sugestoes: r.sugestoes, pergunta, intent: r.intent, ml: r.ml, grafico: r.grafico, cerebro: r.naoEntendi && llmMode() === 'off' ? pergunta : undefined }); if (voz !== 'off' || convRef.current || r.falar) speak(styleReply(r.texto, estilo), voz === 'off' ? 'navegador' : voz, data.settings.kaiVozId) }, 320)
  }

  const perfil = data.settings.kaiImitar !== false ? styleProfile(data.settings.kaiFrases ?? []) : null
  const estilo = data.settings.kaiEstilo ?? (perfil?.curto ? 'curto' : undefined)
  const ask = (pedido: string, anexo?: Anexo) => {
    if (!pedido.trim() && !anexo) return
    if (!pedido.trim()) pedido = `Resume o arquivo ${anexo!.nome}`
    setInput('')
    push({ role: 'user', content: pedido, anexo: anexo && { nome: anexo.nome, texto: anexo.texto }, at: new Date().toISOString() }); play('send'); kaiDo('listen')
    if (anexo && llmMode() === 'off') return answer({ acoes: [], intent: 'arquivo', texto: anexo.previa + '\n\n💡 Ligue o cérebro em **Configurar a Kai** para eu responder perguntas sobre o conteúdo.' }, pedido)
    if (data.settings.kaiImitar !== false) setSettings({ kaiFrases: [...(data.settings.kaiFrases ?? []), pedido.slice(0, 200)].slice(-60) })
    // memória de longo prazo: "lembre que…"
    const fato = factFrom(pedido)
    if (fato) { setSettings({ kaiFatos: [...(data.settings.kaiFatos ?? []).filter(f => f !== fato), fato].slice(-200) }); return answer({ texto: `Guardado na memória 🧠: “${fato}”. Vou usar isso nas próximas conversas.`, acoes: [] }, pedido) }
    // "dança, Kai!" — ela dança de verdade, com música
    if (/\b(dan[cç]a|dan[cç]ar|dan[cç]ando|dance|rebola|baila|requebra)\b/i.test(pedido)) {
      setTimeout(() => kaiDo('dance'), 400); setMood('happy')
      return answer({ acoes: [], intent: 'danca', texto: ['Solta o som! 💃', 'Olha o passinho! 🕺', 'Bora dançar!'][Math.floor(Math.random() * 3)] + ` 🎵 “${nomeDaMusica(data.settings.theme)}”, a música deste tema.` }, pedido)
    }
    if (!anexo && pedeCarta(pedido)) { setTimeout(abrirCarta, 400); const c = cartaDoDia(); return answer({ acoes: [], intent: 'carta', texto: `🃏 Sua carta de hoje é **${c.nome}**: ${c.recado}` }, pedido) }
    // "faz um truque", "voa de vassoura": a Kai faz na hora
    const tq = anexo ? undefined : truquePedido(pedido)
    if (tq) { setTimeout(() => kaiDo(tq.id), 400); setMood('happy'); return answer({ acoes: [], intent: 'truque', texto: `${tq.icone} ${['Olha só!', 'Atenção… lá vai!', 'Um, dois, três…'][Math.floor(Math.random() * 3)]} **${tq.nome}**.` }, pedido) }
    // "Resume: <texto>" sem o cérebro: resumo das frases principais
    const pResumo = pedido.match(/^\s*resume:\s*([\s\S]{20,})$/i)?.[1]
    if (pResumo && llmMode() === 'off') return answer({ acoes: [], intent: 'resumo-texto', texto: resumoLocal(pResumo) }, pedido)
    // ata de reunião → tarefas (texto colado depois de "ata:" ou arquivo anexado + "tarefas")
    const ata = pedido.match(/^\s*(?:ata|tarefas? d[ae] ata|transforma(?:r)? (?:isso )?em tarefas?)\s*[:\n-]\s*([\s\S]{10,})$/i)?.[1] ?? (anexo && /tarefa|a[çc][õo]es|ata\b/i.test(pedido) ? anexo.texto : undefined)
    if (ata) {
      const acoes = tarefasDaAta(ata, data)
      if (acoes.length) return answer({ acoes, intent: 'ata', texto: `Achei **${acoes.length} ${acoes.length === 1 ? 'ação' : 'ações'}** na ata 📝 Desmarque o que não for seu e eu crio as tarefas:` }, pedido)
      if (llmMode() === 'off') return answer({ acoes: [], intent: 'ata', texto: 'Não achei linhas de ação na ata 🤔 Coloque cada ação numa linha começando com "-" (ex.: "- Enviar relatório sexta").' }, pedido)
    }
    // tarefas repetidas
    if (/\b(duplicad|repetid|parecid|iguais)\w*\b/i.test(pedido) && /tarefa|entrega/i.test(pedido)) {
      const ps = duplicadas(data.tasks)
      return answer({ intent: 'duplicadas', acoes: ps.slice(0, 6).map(([, b]) => ({ tipo: 'concluir' as const, id: b.id })),
        texto: ps.length ? `Achei ${ps.length} ${ps.length === 1 ? 'par parecido' : 'pares parecidos'} 👯\n\n${ps.map(([a, b]) => `- **${a.title}** e **${b.title}**`).join('\n')}\n\nSe forem a mesma coisa, posso concluir a segunda de cada par:` : 'Nenhuma tarefa repetida 👌' }, pedido)
    }
    // pauta de reunião de um projeto
    const pauta = pedido.match(/\bpauta\b(?:\s+(?:da reuni[ãa]o|de reuni[ãa]o))?\s+(?:d[oae]s?\s+)?(?:projeto\s+)?(.{2,60})$/i)
    if (pauta) { const md = pautaDoProjeto(data, pauta[1].replace(/[?.!]+$/, '')); if (md) return answer({ acoes: [{ tipo: 'criar_nota', titulo: `Pauta · ${pauta[1].replace(/[?.!]+$/, '')}`, conteudo: md }], intent: 'pauta', texto: md + '\n\nQuer que eu salve como nota?' }, pedido) }
    const r = kai(data, pedido, memory)
    // cérebro grande (modelo de linguagem): quando as regras não entendem, a confiança é baixa ou é conversa/pergunta aberta
    // sem cérebro grande: se ela não entendeu, procura a resposta nas suas notas
    if (llmMode() === 'off' && r.naoEntendi) {
      const hs = keywordSearch(chunksOf([...data.notes, ...diarioComoNotas(data)]), pedido, 3).filter(h => h.score > 1.2)
      if (hs.length) return answer({ acoes: [], intent: 'notas', texto: `Achei isso nas suas notas 📚\n\n${hs.map(h => `• 📄 ${h.title}: ${h.text.slice(0, 220)}${h.text.length > 220 ? '…' : ''}`).join('\n')}` }, pedido)
    }
    // com o cérebro ligado ela responde como um GPT: qualquer pergunta aberta, conversa ou pedido que as regras não têm certeza vai para o modelo
    const palavras = pedido.trim().split(/\s+/).length
    const aberta = /^(por ?que|porque|como|o que|qual|quais|quem|quando|onde|quanto|explica|escreve|escreva|resume|resuma|traduz|traduza|me ajuda|me fala|me conta|d[aá] ideias?|sugere|sugira|cria um texto|faz um|fa[çc]a um|compare|analise|me ensina|voc[eê] (acha|sabe|pode))/i.test(pedido.trim())
    // contas com os seus dados ficam com as regras (o cérebro não sabe somar seus números direito)
    const big = llmMode() !== 'off' && !['planejar_dia', 'numeros', 'fim_dia', 'jogo', 'ajuda'].includes(r.intent ?? '') && (!!anexo || r.naoEntendi || r.ml || (r.confianca ?? 1) < .8 || aberta || (/\?\s*$/.test(pedido) && !r.acoes?.length && palavras > 3) || (['oi', 'ajuda', 'valeu'].includes(r.intent ?? '') && palavras > 3) || (palavras > 10 && !r.acoes?.length))
    if (big) {
      setTyping(true); setMood('think')
      const comArquivo = (m: { content: string; anexo?: { nome: string; texto: string } }) => m.anexo ? `${m.content}\n\n[Arquivo anexado: ${m.anexo.nome}]\n${m.anexo.texto.slice(0, 6000)}` : m.content
      const hist = [...msgs.filter(m => m.content && !m.escrevendo).map(m => ({ role: m.role, content: comArquivo(m) })), { role: 'user' as const, content: comArquivo({ content: pedido, anexo }) }]
      // a resposta vai aparecendo palavra por palavra numa bolha que cresce
      let escrevendo = false
      const aosPoucos = (t: string) => {
        if (!t) return
        if (!escrevendo) { escrevendo = true; setTyping(false); setProg(''); setMsgs(all => [...all, { role: 'assistant', content: t, escrevendo: true }]) }
        else setMsgs(all => all.map(m => m.escrevendo ? { ...m, content: t } : m))
      }
      const tirarRascunho = () => setMsgs(all => all.filter(m => !m.escrevendo))
      askLlm(data, hist, (p, t) => setProg(p < 1 ? `Baixando o cérebro da Kai… ${Math.round(p * 100)}%` : t ? '' : ''), aosPoucos)
        .then(x => { setProg(''); setTyping(false); setMood('happy'); gain(1); kaiDo('nod'); tirarRascunho()
          push({ role: 'assistant', content: x.texto + (x.fontes.length ? `\n\n📚 Das suas notas: ${x.fontes.slice(0, 3).join(' · ')}` : ''), acoes: x.acoes, pergunta: pedido, intent: 'llm', usou: oQueUsou(data, x.fontes) })
          if (voz !== 'off' || convRef.current) speak(x.texto, voz === 'off' ? 'navegador' : voz, data.settings.kaiVozId) })
        .catch(e => { setProg(''); setTyping(false); tirarRascunho(); logErro('cérebro grande', e); toast(`🧠 ${erroAmigavel(e)} Respondi do jeito simples.`); continuar(r, pedido) })
      return
    }
    continuar(r, pedido)
  }
  const continuar = (r: KaiReply, pedido: string) => {
    if (r.naoEntendi) { lastMiss.current = pedido; return answer(r, pedido) }
    // aprendizado sozinha: você reformulou e agora ela entendeu → liga a frase antiga a esta intenção
    if (lastMiss.current && r.intent && !['oi', 'valeu', 'ajuda'].includes(r.intent)) {
      const old = lastMiss.current; lastMiss.current = null
      gain(4, { kai: [...taught.filter(t => t.frase !== norm(old)), { frase: norm(old), intent: r.intent }] })
      return answer({ ...r, texto: `${r.texto}\n\n💡 Aprendi: quando você disser “${old}”, é isso.` }, pedido)
    }
    lastMiss.current = null
    gain(1)
    answer(r, pedido)
  }
  /** liga o modelo de linguagem (no aparelho, ou o servidor se já configurado) e refaz a pergunta */
  const ligarCerebro = (mi: number) => {
    const q = msgs[mi]?.cerebro; if (!q) return
    if (!pcBrain() && !webgpuOk()) { onConfig?.(); toast('🧠 Este navegador não roda o cérebro no aparelho. Use o app do PC (Edge/Chrome) ou ligue um servidor local em Configurar a Kai.'); return }
    setLlm({ mode: 'local' })
    setMsgs(all => all.map((x, i) => i === mi ? { ...x, cerebro: undefined } : x))
    toast(pcBrain() ? '🧠 Cérebro ligado. Na primeira vez ele baixa uma vez do GitHub (~1,3 GB) e depois funciona sem internet.' : '🧠 Cérebro ligado. Na primeira vez ele baixa uma vez (~1,5 GB) e depois funciona sem internet.')
    ask(q)
  }
  const teach = (mi: number, intent: string) => {
    const m = msgs[mi]; if (!m.pergunta) return
    lastMiss.current = null
    gain(5, { kai: [...taught.filter(t => t.frase !== norm(m.pergunta!)), { frase: norm(m.pergunta), intent }] })
    setMsgs(all => all.map((x, i) => i === mi ? { ...x, sugestoes: undefined, content: 'Anotado! 📝 Da próxima vez eu entendo.' } : x))
    answer(runIntent(intent, data, m.pergunta), m.pergunta)
  }
  /** 👍 / 👎 numa resposta: reforça ou corrige o que ela aprendeu */
  const vote = (mi: number, bom: boolean) => {
    const m = msgs[mi]; if (!m.pergunta || !m.intent) return
    const f = norm(m.pergunta)
    if (bom) setSettings({ kaiAuto: [{ frase: f, intent: m.intent }, ...auto.filter(a => a.frase !== f)].slice(0, 5000), kaiStats: { ...stats, ok: stats.ok + 1 } })
    else {
      setSettings({ kaiAuto: auto.filter(a => a.frase !== f), kai: taught.filter(t => t.frase !== f), kaiStats: { ...stats, erro: stats.erro + 1 } })
      const ranked = INTENTS.filter(i => i.id !== m.intent && !['oi', 'valeu'].includes(i.id)).slice(0, 40)
      const r = kai({ ...data }, m.pergunta, [])
      const sug = (r.sugestoes ?? ranked.map(i => ({ id: i.id, label: i.label }))).filter(x => x.id !== m.intent).slice(0, 6)
      push({ role: 'assistant', content: 'Poxa, desculpa! 🙈 O que você quis dizer? Eu aprendo na hora.', sugestoes: sug, pergunta: m.pergunta })
      play('boing')
    }
    setMsgs(all => all.map((x, i) => i === mi ? { ...x, voto: bom ? 'bom' : 'ruim' } : x))
  }
  // desfazer direto na resposta: volta tarefas, agenda, notas e lembretes de antes dessa ação
  const antes = useRef<Record<number, typeof data>>({})
  const desfazer = (mi: number) => {
    const a = antes.current[mi]; if (!a) return
    replaceAll({ ...data, tasks: a.tasks, events: a.events, notes: a.notes, lembretes: a.lembretes, metas: a.metas, gastos: a.gastos, apagados: a.apagados })
    delete antes.current[mi]; setMsgs(all => all.map((x, i) => i === mi ? { ...x, applied: false } : x)); toast('↩ Desfeito'); kaiDo('nod')
  }
  const apply = (mi: number) => {
    const m = msgs[mi]; if (!m.acoes) return
    const chosen = m.acoes.filter((_, i) => checked[`${mi}:${i}`] !== false)
    if (!chosen.length) return
    // aprendizado sozinha: você aprovou → essa frase vira exemplo de treino dessa intenção
    const learned = m.pergunta && m.intent && !taught.some(t => t.frase === norm(m.pergunta!)) ? [{ frase: norm(m.pergunta), intent: m.intent }, ...auto.filter(a => a.frase !== norm(m.pergunta!))]
      .map(a => ({ ...a, frase: a.frase.slice(0, 140) })).slice(0, 5000) : auto
    antes.current[mi] = data
    replaceAll({ ...applyActions(data, chosen), settings: { ...data.settings, kaiXp: xp + 3, kaiAuto: learned, kaiStats: { ...stats, ok: stats.ok + 1 } } })
    if (chosen.some(a => a.tipo === 'lembrete') && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
    if (kaiLevel(xp + 3).n > lv.n) toast(`🎉 A Kai subiu para o nível ${lv.n + 1}!`)
    setMsgs(all => all.map((x, i) => i === mi ? { ...x, applied: true } : x))
    setMood('happy'); navigator.vibrate?.(15); kaiDo('cheer')
    toast(`${chosen.length} ${chosen.length === 1 ? 'ação feita' : 'ações feitas'} ✨ · Ctrl+Z desfaz`)
  }

  // ---- arquivo arrastado ou escolhido no 📎 ----
  const [anexo, setAnexo] = useState<Anexo>(), [arrastando, setArrastando] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)
  const anexar = (f: File) => {
    toast(`📎 Lendo ${f.name}…`)
    lerAnexo(f).then(a => { setAnexo(a); entrada.current?.focus(); kaiDo('nod') }).catch(e => toast(`📎 ${erroAmigavel(e)}`))
  }
  // ---- copiar / salvar como nota ----
  const copiar = (t: string) => navigator.clipboard?.writeText(t).then(() => toast('📋 Copiado'), () => toast('Não consegui copiar'))
  const salvarNota = (m: Msg) => {
    const i = msgs.indexOf(m), perg = msgs.slice(0, i).reverse().find(x => x.role === 'user')?.content
    const titulo = (perg ?? m.content.split('\n')[0]).replace(/[#*_`>]/g, '').trim().slice(0, 60) || 'Resposta da Kai'
    const n = upsertNote({ title: titulo, body: m.content, folder: 'Kai', tags: ['kai'], icon: '💬' })
    play('pop'); kaiDo('tada')
    toast('📝 Salvo no caderno', { label: 'Abrir', run: () => { requestNote(n.id); window.dispatchEvent(new CustomEvent('kairotec:ir', { detail: 'notas' })); onFechar?.() } })
  }
  // ---- memória das conversas anteriores ----
  const guardarMemoria = (ms: Msg[]) => {
    const novas = ms.filter(m => !m.escrevendo && (!data.settings.kaiMemoriaAte || (m.at ?? '') > data.settings.kaiMemoriaAte))
    const simples = resumoSimples(novas); if (!simples) return
    const ate = new Date().toISOString(), antes = data.settings.kaiMemorias ?? []
    setSettings({ kaiMemorias: [...antes, simples].slice(-30), kaiMemoriaAte: ate })
    // com o cérebro ligado, troca pelo resumo de verdade (em segundo plano)
    resumirConversa(novas.filter(m => m.content).map(m => ({ role: m.role, content: m.content }))).then(r => {
      if (r) setSettings({ kaiMemorias: [...antes, `${simples.slice(0, 5)}: ${r}`].slice(-30) })
    })
  }
  const novaConversa = () => { guardarMemoria(msgs); setMsgs([]); setChecked({}); play('whoosh'); kaiDo('spin'); toast('🧹 Conversa nova. Guardei um resumo da anterior para lembrar depois.') }
  // conversa parada há mais de 6 h: guarda o resumo (a conversa continua na tela)
  useEffect(() => {
    const ult = [...msgs].reverse().find(m => m.at)?.at
    if (ult && Date.now() - new Date(ult).getTime() > 6 * 3600e3 && (!data.settings.kaiMemoriaAte || ult > data.settings.kaiMemoriaAte)) guardarMemoria(msgs)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // "Kai, resume isso" vindo de um texto selecionado em qualquer tela
  useEffect(() => {
    const h = () => { const t = pegarPendente(); if (t) setTimeout(() => ask(t), 350) }
    window.addEventListener('kairotec:kai-perguntar', h); return () => window.removeEventListener('kairotec:kai-perguntar', h)
  })
  useEffect(() => {
    const h = () => { if (sessionStorage.getItem('kairotec:ouvir')) { sessionStorage.removeItem('kairotec:ouvir'); if (!convRef.current) comecarConversa() } }
    h(); window.addEventListener('kairotec:kai-ouvir', h); return () => window.removeEventListener('kairotec:kai-ouvir', h)
  })
  useEffect(() => { const t = pegarPendente(); if (t) setTimeout(() => ask(t), 900) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // cérebro do PC: já carrega enquanto você digita
  useEffect(() => { aquecerCerebro() }, [])
  // foto ou PDF compartilhado de outro app
  useEffect(() => {
    const h = () => { const f = pegarArquivo(); if (f) anexar(f) }
    h(); window.addEventListener('kairotec:kai-arquivo', h); return () => window.removeEventListener('kairotec:kai-arquivo', h)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!onFechar) return; const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [onFechar])

  return <div className={`ai-chat card ${compacto ? 'compacto' : ''} ${arrastando ? 'arrastando' : ''}`}
    onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setArrastando(true) } }} onDragLeave={e => { if (e.currentTarget === e.target) setArrastando(false) }}
    onDrop={e => { e.preventDefault(); setArrastando(false); const f = e.dataTransfer.files?.[0]; if (f) anexar(f) }}>
    {arrastando && <div className="ai-solte"><Ic n="paperclip" /> Solte o arquivo para a Kai ler (Excel, CSV, PDF ou texto)</div>}
    <div className="ai-topo"><span className="ai-topo-kai"><KaiBuddy size={50} chegaVoando mood={typing ? 'think' : mood} level={xp} label="Brincar com a Kai" onTap={() => kaiDo(BRINCAR[Math.floor(Math.random() * BRINCAR.length)])} /></span><div style={{ flex: 1 }}><b>Kai</b><small>{typing ? 'digitando…' : `online · nível ${lv.n}`}</small></div>
      {msgs.length > 0 && <button className="btn ghost icon sm" onClick={novaConversa} aria-label="Nova conversa" title="Nova conversa (a Kai guarda um resumo desta)"><Ic n="brush-cleaning" /></button>}
      {onExpandir && <button className="btn ghost icon sm" onClick={onExpandir} aria-label="Abrir a tela da Kai" title="Abrir a tela da Kai">⤢</button>}
      {onFechar && <button className="btn ghost icon sm" onClick={onFechar} aria-label="Fechar conversa" title="Fechar (Esc)">✕</button>}</div>
    <div className="ai-msgs scroll" ref={caixa}>
      {!msgs.length && <div className="ai-hello">
        <motion.div className="ai-hello-ico" initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: .5 }}><Ic n="message-circle" /></motion.div>
        <b>Oi{data.settings.userName ? `, ${data.settings.userName.split(' ')[0]}` : ''}! Eu sou a Kai.</b>
        <span className="muted">Toque num atalho ou escreva do seu jeito.</span>
        <div className="ai-presets">{[...new Set([...frequentes(data.settings.kaiFrases ?? [], compacto ? 2 : 3), ...chipsDaHora()])].slice(0, compacto ? 4 : 8).map((l, i) => <motion.button key={l} className="chip" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .05 + i * .04 }} whileHover={{ y: -2 }} whileTap={{ scale: .95 }} onClick={() => ask(l)}>{l}</motion.button>)}</div>
      </div>}
      {pulo > 0 && <button className="btn ghost sm ai-antigas" onClick={() => setQuantas(q => q + 30)}>Ver mensagens anteriores ({pulo})</button>}
      <AnimatePresence initial={false}>{msgs.slice(pulo).map((m, k) => { const mi = pulo + k; return <motion.div key={mi} className={`ai-msg ${m.role}`} initial={{ opacity: 0, y: 8, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}>
        {m.role === 'assistant' && <span className="ai-av"><KaiFace size={28} mood={m.sugestoes ? 'wow' : 'idle'} level={xp} /></span>}
        <div className="ai-col">
          <div className={`ai-bubble ${m.escrevendo ? 'escrevendo' : ''}`}>{m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}{m.anexo && <span className="ai-anexo"><Ic n="paperclip" /> {m.anexo.nome}</span>}{m.grafico && <MiniGrafico g={m.grafico} />}</div>
          {m.role === 'assistant' && !m.escrevendo && m.content.length > 2 && <div className="ai-ferr">
            <button onClick={() => copiar(m.content)} title="Copiar a resposta"><Ic n="clipboard-list" /> Copiar</button>
            <button onClick={() => salvarNota(m)} title="Salvar a resposta como nota no caderno"><Ic n="notebook-pen" /> Salvar como nota</button>
            {m.intent === 'llm' && m.pergunta && <><button onClick={() => ask(`${m.pergunta} (responda bem mais curto)`)} title="Pedir de novo, mais curto"><Ic n="zap" /> Mais curto</button>
              <button onClick={() => ask(`${m.pergunta} (explique com mais detalhes e exemplos)`)} title="Pedir de novo, com mais detalhes"><Ic n="book-open" /> Detalhar</button></>}</div>}
          {m.usou && !m.escrevendo && <details className="ai-usou"><summary><Ic n="info" /> O que a Kai usou</summary>{m.usou}</details>}
          {m.role === 'assistant' && m.intent && m.pergunta && !m.voto && <div className="ai-vote"><button onClick={() => vote(mi, true)} title="Acertou"><Ic n="thumbs-up" /></button><button onClick={() => vote(mi, false)} title="Não era isso"><Ic n="thumbs-down" /></button>{m.ml && <small>palpite do modelo</small>}</div>}
          {m.cerebro && llmMode() === 'off' && <div className="ai-teach"><motion.button className="chip on" whileTap={{ scale: .95 }} onClick={() => ligarCerebro(mi)}><Ic n="brain" /> Ligar o cérebro e responder isso</motion.button></div>}
          {!!m.sugestoes?.length && <div className="ai-teach">{m.sugestoes.map(s => <motion.button key={s.id} className="chip" whileTap={{ scale: .95 }} onClick={() => teach(mi, s.id)}>{s.label}</motion.button>)}</div>}
          {!!m.acoes?.length && <div className={`ai-acts ${m.applied ? 'done' : ''}`}>
            {m.acoes.map((a, i) => <label key={i} className="ai-act"><input type="checkbox" disabled={m.applied} checked={checked[`${mi}:${i}`] !== false} onChange={e => setChecked(c => ({ ...c, [`${mi}:${i}`]: e.target.checked }))} /><span>{comIcones(describe(data, a))}</span></label>)}
            {m.applied ? <div className="row muted" style={{ fontSize: 12, gap: 8 }}><Ic n="check" /> Feito{antes.current[mi] && <button className="btn ghost sm" onClick={() => desfazer(mi)}><Ic n="undo-2" /> Desfazer</button>}</div> : <Btn variant="sm primary" onClick={() => apply(mi)}><Icon n="check" s={14} /> {m.acoes.length === 1 ? 'Sim, pode fazer' : 'Fazer as selecionadas'}</Btn>}
          </div>}
        </div>
      </motion.div> })}</AnimatePresence>
      {typing && <div className="ai-msg assistant"><span className="ai-av"><KaiFace size={28} mood="think" level={xp} /></span><div className="ai-bubble ai-typing">{prog ? <span style={{ fontSize: 12 }}>{prog}</span> : <><i /><i /><i /></>}</div></div>}
    </div>
    {conv && <div className="conv-bar"><span className="conv-dot" />{ouvindo ? <span>{ouvindo === '…' ? 'Ouvindo… fale com a Kai' : ouvindo}</span> : <span className="muted">Kai falando…</span>}<button className="btn sm ghost" onClick={pararConversa}>Parar</button></div>}
    {anexo && <div className="ai-anexo-pronto"><Ic n="paperclip" /> {anexo.nome}<button type="button" onClick={() => setAnexo(undefined)} aria-label="Tirar arquivo">✕</button></div>}
    {msgs.length > 0 && !input && !typing && !conv && <div className="ai-sug-hora" aria-label="Sugestões">{chipsDaHora().slice(0, 3).map(l => <button key={l} type="button" className="chip" onClick={() => ask(l)}>{l}</button>)}</div>}
    <form className="ai-input" onSubmit={e => { e.preventDefault(); const a = anexo; setAnexo(undefined); ask(input, a) }}>
      <input ref={arquivo} type="file" hidden accept=".xlsx,.xlsm,.csv,.tsv,.pdf,.txt,.md,.json,image/*" onChange={e => { const f = e.target.files?.[0]; if (f) anexar(f); e.target.value = '' }} />
      <button type="button" className="btn ghost icon" onClick={() => arquivo.current?.click()} title="Mandar um arquivo (Excel, CSV, PDF, texto) — ou arraste para cá" aria-label="Anexar arquivo"><Ic n="paperclip" /></button>
      <input ref={entrada} className="input" placeholder={anexo ? `Pergunte sobre ${anexo.nome}…` : compacto || innerWidth < 600 ? 'Fale com a Kai…' : 'Ex.: cria tarefa revisar OTIF sexta'} value={input} onChange={e => setInput(e.target.value)} />
      <Btn variant="primary" disabled={!input.trim() && !anexo}>Enviar</Btn>
      <button type="button" className={`btn conv-btn ${conv ? 'on' : ''}`} title={conv ? 'Parar conversa' : 'Conversar por voz (sem tocar em nada)'} onClick={async () => { if (conv) return pararConversa(); const { ditadoDoWindows } = await import('../lib/voice'); if (ditadoDoWindows(entrada.current)) { toast('🎤 Pode falar: o Windows escreve a mensagem. Depois aperte Enter.'); return } comecarConversa() }}>{comIcones(conv ? '⏹' : '🎙️')}</button>
    </form>
  </div>
}

/** Gráfico de barras pequeno dentro da resposta da Kai. */
function MiniGrafico({ g }: { g: NonNullable<Msg['grafico']> }) {
  const max = Math.max(1, ...g.barras.map(b => b.v))
  return <figure className="kai-graf" aria-label={g.titulo}><figcaption>{g.titulo}</figcaption>
    <div className="kai-graf-b">{g.barras.map((b, i) => <div key={i} className={b.destaque ? 'on' : ''} title={`${b.l}: ${b.v}${g.suf ?? ''}`}>
      <small>{b.v}{g.suf ?? ''}</small><i style={{ height: `${Math.max(4, b.v / max * 100)}%` }} /><span>{b.l}</span></div>)}</div></figure>
}
