import { styleReply } from '../lib/texto'
import { erroAmigavel, logErro } from '../lib/diag'
import { chunksOf, keywordSearch, semanticOn, setSemantic, indexNotes } from '../lib/rag'
import { askLlm, factFrom, hasKey, llmMode, llmModel, LOCAL_MODELS, setLlm, webgpuOk, loadLocal, serverUrl, serverModel, SERVER_URL, SERVER_MODEL, pcBrain, PC_BRAIN, type LlmMode } from '../lib/llm'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { play } from '../lib/sound'
import { Btn, Card, Icon, Page, Seg, spring } from '../components/ui'
import { applyActions, describe, type Action } from '../lib/ai'
import { Receipt } from '../components/Receipt'
import { KaiBuddy, KaiFace, kaiDo, kaiLevel, KAI_LEVELS, OutfitPreview, type KaiAct, type Mood } from '../components/Kai'
import { Markdown } from '../components/Markdown'
import { achievements, OUTFITS } from '../lib/wellbeing'
import { season } from '../lib/life'
import { ELEVEN_VOICES, elevenKey, setElevenKey, speak, stopSpeaking, whenSilent } from '../lib/speech'
import { styleProfile } from '../lib/plano'
import { pushAccuracy } from '../lib/kaiplus'
import { brainAccuracy, routineHints, INTENTS, kai, norm, runIntent, type KaiReply } from '../lib/kai'

type Msg = { role: 'user' | 'assistant'; content: string; acoes?: Action[]; applied?: boolean; sugestoes?: KaiReply['sugestoes']; pergunta?: string; intent?: string; ml?: boolean; voto?: 'bom' | 'ruim'; cerebro?: string }
/** Toque na Kai dentro da conversa: um gesto surpresa. */
const BRINCAR: KaiAct[] = ['hop', 'spin', 'jelly', 'heart', 'flip', 'wiggle', 'tada', 'boop', 'bow', 'roll', 'sing', 'peek']
const CHIPS = ['Me lembra de beber água em 1 hora', 'O que tenho hoje?', 'Por onde eu começo?', 'O que está atrasado?', 'Planeja minha semana', 'Resumo pro gestor', 'Como estou indo?']

/** Kai: assistente por regras que aprende com você e evolui com o uso. */
export default function Assistant() {
  const { data, replaceAll, setSettings, toast, upsertTask, startTimer } = useStore()
  const hints = routineHints(data, data.settings.kaiDismissed ?? [])
  const WDN = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
  const nextWd = (wd: number) => { const x = new Date(); x.setDate(x.getDate() + (((wd - x.getDay()) + 7) % 7 || 7)); return x.toISOString().slice(0, 10) }
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState(() => { try { const d = localStorage.getItem('kairotec:kai-draft'); if (d) { localStorage.removeItem('kairotec:kai-draft'); return d } } catch { /* ignore */ } return '' })
  const [typing, setTyping] = useState(false)
  const [prog, setProg] = useState('')
  const [mood, setMood] = useState<Mood>('happy')
  const [rc, setRc] = useState(false)
  const [aba, setAba] = useState<'conversa' | 'config'>('conversa')
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const end = useRef<HTMLDivElement>(null)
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
  const [acc, setAcc] = useState<number | string>('…')
  useEffect(() => { const t = setTimeout(() => setAcc(brainAccuracy(memory)), 400); return () => clearTimeout(t) }, [taught.length, auto.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const lv = kaiLevel(xp)
  const voz = data.settings.kaiVoz ?? 'off'
  const [key, setKey] = useState(elevenKey())
  const hist = data.settings.kaiHist ?? []
  // guarda a nota de acerto do dia (para o gráfico de evolução)
  useEffect(() => { if (typeof acc === 'number' && hist[hist.length - 1]?.a !== acc) setSettings({ kaiHist: pushAccuracy(hist, acc) }) }, [acc]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopSpeaking(), [])
  const achs = achievements(data)

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, typing])

  // XP: cada ajuda deixa a Kai mais esperta (e com acessórios novos)
  const gain = (n: number, extra: Partial<typeof data.settings> = {}) => {
    const before = kaiLevel(xp).n, after = kaiLevel(xp + n)
    setSettings({ ...extra, kaiXp: xp + n })
    if (after.n > before) { play('chime'); toast(`🎉 A Kai subiu para o nível ${after.n}: ${after.name}! Ganhou ${after.item}.`); setMood('wow'); navigator.vibrate?.([20, 40, 20]) }
  }

  const push = (m: Msg) => setMsgs(all => { if (m.acoes?.length) setChecked(c => ({ ...c, ...Object.fromEntries(m.acoes!.map((_, i) => [`${all.length}:${i}`, true])) })); return [...all, m] })
  const answer = (r: KaiReply, pergunta: string) => {
    if (r.tema) setSettings({ theme: r.tema })
    if (r.recibo) setTimeout(() => setRc(true), 600)
    if (r.foco) { const t = data.tasks.filter(x => x.status !== 'done').sort((a, b) => ({ alta: 0, media: 1, baixa: 2 }[a.priority] - { alta: 0, media: 1, baixa: 2 }[b.priority]) || (a.due ?? '9').localeCompare(b.due ?? '9'))[0]; if (t) setTimeout(() => startTimer(t.id, 'pomodoro'), 500) }
    if (r.intent === 'reuniao') setTimeout(() => window.dispatchEvent(new CustomEvent('kairotec:meeting', { detail: { title: r.reuniao } })), 600)
    setTyping(true); setMood('think')
    setTimeout(() => { setTyping(false); setMood(r.naoEntendi ? 'wow' : 'happy'); if (r.naoEntendi) kaiDo('shake'); else if (r.acoes?.length) kaiDo('bounce'); push({ role: 'assistant', content: styleReply(r.texto, estilo), acoes: r.acoes, sugestoes: r.sugestoes, pergunta, intent: r.intent, ml: r.ml, cerebro: r.naoEntendi && llmMode() === 'off' ? pergunta : undefined }); if (voz !== 'off' || convRef.current) speak(styleReply(r.texto, estilo), voz === 'off' ? 'navegador' : voz, data.settings.kaiVozId) }, 320)
  }

  const perfil = data.settings.kaiImitar !== false ? styleProfile(data.settings.kaiFrases ?? []) : null
  const estilo = data.settings.kaiEstilo ?? (perfil?.curto ? 'curto' : undefined)
  const ask = (pedido: string) => {
    if (!pedido.trim()) return
    setInput('')
    push({ role: 'user', content: pedido }); play('send'); kaiDo('listen')
    if (data.settings.kaiImitar !== false) setSettings({ kaiFrases: [...(data.settings.kaiFrases ?? []), pedido.slice(0, 200)].slice(-60) })
    // memória de longo prazo: "lembre que…"
    const fato = factFrom(pedido)
    if (fato) { setSettings({ kaiFatos: [...(data.settings.kaiFatos ?? []).filter(f => f !== fato), fato].slice(-200) }); return answer({ texto: `Guardado na memória 🧠: “${fato}”. Vou usar isso nas próximas conversas.`, acoes: [] }, pedido) }
    // "dança, Kai!" — ela dança de verdade, com música
    if (/\b(dan[cç]a|dan[cç]ar|dan[cç]ando|dance|rebola|baila|requebra)\b/i.test(pedido)) {
      setTimeout(() => kaiDo('dance'), 400); setMood('happy')
      return answer({ acoes: [], intent: 'danca', texto: ['Solta o som! 💃🎶', 'Olha o passinho! 🕺✨', 'Bora dançar! 🎵 (dois cliques em mim também fazem eu dançar)'][Math.floor(Math.random() * 3)] }, pedido)
    }
    const r = kai(data, pedido, memory)
    // cérebro grande (modelo de linguagem): quando as regras não entendem, a confiança é baixa ou é conversa/pergunta aberta
    // sem cérebro grande: se ela não entendeu, procura a resposta nas suas notas
    if (llmMode() === 'off' && r.naoEntendi) {
      const hs = keywordSearch(chunksOf(data.notes), pedido, 3).filter(h => h.score > 1.2)
      if (hs.length) return answer({ acoes: [], intent: 'notas', texto: `Achei isso nas suas notas 📚\n\n${hs.map(h => `• 📄 ${h.title}: ${h.text.slice(0, 220)}${h.text.length > 220 ? '…' : ''}`).join('\n')}` }, pedido)
    }
    // com o cérebro ligado ela responde como um GPT: qualquer pergunta aberta, conversa ou pedido que as regras não têm certeza vai para o modelo
    const palavras = pedido.trim().split(/\s+/).length
    const aberta = /^(por ?que|porque|como|o que|qual|quais|quem|quando|onde|quanto|explica|escreve|escreva|resume|resuma|traduz|traduza|me ajuda|me fala|me conta|d[aá] ideias?|sugere|sugira|cria um texto|faz um|fa[çc]a um|compare|analise|me ensina|voc[eê] (acha|sabe|pode))/i.test(pedido.trim())
    const big = llmMode() !== 'off' && (r.naoEntendi || r.ml || (r.confianca ?? 1) < .8 || aberta || (/\?\s*$/.test(pedido) && !r.acoes?.length && palavras > 3) || (['oi', 'ajuda', 'valeu'].includes(r.intent ?? '') && palavras > 3) || (palavras > 10 && !r.acoes?.length))
    if (big) {
      setTyping(true); setMood('think')
      const hist = [...msgs.filter(m => m.content).map(m => ({ role: m.role, content: m.content })), { role: 'user' as const, content: pedido }]
      askLlm(data, hist, (p, t) => setProg(p < 1 ? `Baixando o cérebro da Kai… ${Math.round(p * 100)}%` : t ? '' : ''))
        .then(x => { setProg(''); setTyping(false); setMood('happy'); gain(1); kaiDo('nod')
          push({ role: 'assistant', content: x.texto + (x.fontes.length ? `\n\n📚 Das suas notas: ${x.fontes.slice(0, 3).join(' · ')}` : ''), acoes: x.acoes, pergunta: pedido, intent: 'llm' })
          if (voz !== 'off' || convRef.current) speak(x.texto, voz === 'off' ? 'navegador' : voz, data.settings.kaiVozId) })
        .catch(e => { setProg(''); setTyping(false); logErro('cérebro grande', e); toast(`🧠 ${erroAmigavel(e)} Respondi do jeito simples.`); continuar(r, pedido) })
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
    if (!pcBrain() && !webgpuOk()) { setAba('config'); toast('🧠 Este navegador não roda o cérebro no aparelho. Use o app do PC (Edge/Chrome) ou ligue um servidor local em Configurar a Kai.'); return }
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
  const apply = (mi: number) => {
    const m = msgs[mi]; if (!m.acoes) return
    const chosen = m.acoes.filter((_, i) => checked[`${mi}:${i}`] !== false)
    if (!chosen.length) return
    // aprendizado sozinha: você aprovou → essa frase vira exemplo de treino dessa intenção
    const learned = m.pergunta && m.intent && !taught.some(t => t.frase === norm(m.pergunta!)) ? [{ frase: norm(m.pergunta), intent: m.intent }, ...auto.filter(a => a.frase !== norm(m.pergunta!))]
      .map(a => ({ ...a, frase: a.frase.slice(0, 140) })).slice(0, 5000) : auto
    replaceAll({ ...applyActions(data, chosen), settings: { ...data.settings, kaiXp: xp + 3, kaiAuto: learned, kaiStats: { ...stats, ok: stats.ok + 1 } } })
    if (chosen.some(a => a.tipo === 'lembrete') && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
    if (kaiLevel(xp + 3).n > lv.n) toast(`🎉 A Kai subiu para o nível ${lv.n + 1}!`)
    setMsgs(all => all.map((x, i) => i === mi ? { ...x, applied: true } : x))
    setMood('happy'); navigator.vibrate?.(15); kaiDo('cheer')
    toast(`${chosen.length} ${chosen.length === 1 ? 'ação feita' : 'ações feitas'} ✨ · Ctrl+Z desfaz`)
  }

  return <Page>
    <Receipt open={rc} close={() => setRc(false)} />
    <div className="head"><div><h1>Kai</h1><p>Sua assistente de bolso: entende pedidos do dia a dia, aprende com você e evolui com o uso.</p></div><div className="sp" />
      <button className="btn ghost sm" onClick={() => kaiDo('dance')} title="A Kai dança com música (dois cliques nela também)">💃 Dançar</button>
      <Seg value={aba} onChange={setAba} options={[{ v: 'conversa', l: '💬 Conversa' }, { v: 'config', l: '⚙️ Configurar a Kai' }]} /></div>
    {aba === 'config' ? <div className="ai-conf">
        <Brain />
        <Card title="💬 Jeito de responder" sub={{ curto: 'curtinho', normal: 'normal', detalhado: 'detalhado' }[data.settings.kaiEstilo ?? 'normal']}>
          <div className="row wrap" style={{ gap: 6 }}>{([['curto', '⚡ Curtinho'], ['normal', 'Normal'], ['detalhado', '📖 Detalhado']] as const).map(([k, l]) =>
            <button key={k} className={`chip ${(data.settings.kaiEstilo ?? 'normal') === k ? 'on' : ''}`} onClick={() => setSettings({ kaiEstilo: k })}>{l}</button>)}</div>
          <label className="list-row" style={{ cursor: 'pointer', marginTop: 8 }}><input type="checkbox" checked={data.settings.kaiImitar !== false} onChange={e => setSettings({ kaiImitar: e.target.checked })} />
            <span style={{ fontSize: 13 }}>🪞 Aprender o meu jeito de escrever{perfil ? ` — ela notou: ${[perfil.curto ? 'frases curtas' : 'frases completas', perfil.informal ? 'informal' : perfil.formal ? 'formal' : '', perfil.emoji ? 'com emoji' : 'sem emoji'].filter(Boolean).join(', ')}` : ' (precisa de umas 5 mensagens)'}</span></label>
        </Card>
        <Card title="🔊 Voz da Kai" sub={voz === 'off' ? 'desligada' : voz === 'elevenlabs' ? 'ElevenLabs' : 'voz do aparelho'}>
          <div className="row wrap" style={{ gap: 6 }}>{([['off', 'Muda'], ['navegador', 'Voz do aparelho (grátis)'], ['elevenlabs', 'ElevenLabs']] as const).map(([k, l]) =>
            <button key={k} className={`chip ${voz === k ? 'on' : ''}`} onClick={() => setSettings({ kaiVoz: k })}>{l}</button>)}</div>
          {voz === 'elevenlabs' && <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            <input className="input" type="password" placeholder="Sua chave da ElevenLabs (xi-api-key)" value={key} onChange={e => setKey(e.target.value)} onBlur={() => { setElevenKey(key); if (key) toast('Chave salva só neste aparelho 🔒') }} autoComplete="off" />
            <select className="input" value={data.settings.kaiVozId ?? ELEVEN_VOICES[0].id} onChange={e => setSettings({ kaiVozId: e.target.value })} aria-label="Voz">{ELEVEN_VOICES.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}</select>
            <small className="muted">Chave grátis em elevenlabs.io → API Keys. Fica só neste aparelho.</small>
          </div>}
          {voz !== 'off' && <Btn variant="sm" onClick={async () => { const r = await speak(`Oi${data.settings.userName ? ', ' + data.settings.userName.split(' ')[0] : ''}! Eu sou a Kai. Bora organizar o dia?`, voz, data.settings.kaiVozId); if (r === 'fallback') toast('A ElevenLabs não respondeu — usei a voz do aparelho') }} style={{ marginTop: 10 }}>▶ Testar voz</Btn>}
        </Card>
        <Card title="📈 Evolução do acerto" sub={hist.length ? `${hist[hist.length - 1].a}% hoje` : ''}>
          {hist.length < 2 ? <div className="muted" style={{ fontSize: 13 }}>Volte amanhã para ver a curva — a Kai mede o próprio acerto todo dia.</div> :
            <svg viewBox="0 0 300 80" className="kai-spark" role="img" aria-label={`Acerto de ${hist[0].a}% para ${hist[hist.length - 1].a}%`}>
              {(() => { const xs = hist.map((h, i) => [10 + i * 280 / Math.max(1, hist.length - 1), 70 - h.a * .6] as const), d = xs.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
                return <><path d={`${d} L${xs[xs.length - 1][0]} 72 L10 72Z`} fill="var(--accent-soft)" /><motion.path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} />
                  {xs.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.6" fill="var(--accent)"><title>{hist[i].d}: {hist[i].a}%</title></circle>)}</> })()}
            </svg>}
        </Card>
    </div> : <div className="ai">
      <div className="ai-chat card">
        <div className="ai-topo"><span className="ai-topo-kai"><KaiBuddy size={50} chegaVoando mood={typing ? 'think' : mood} level={xp} label="Brincar com a Kai" onTap={() => kaiDo(BRINCAR[Math.floor(Math.random() * BRINCAR.length)])} /></span><div style={{ flex: 1 }}><b>Kai</b><small>{typing ? 'digitando…' : `online · nível ${lv.n}`}</small></div>
          <button className="btn ghost icon sm" onClick={() => setAba('config')} aria-label="Configurar a Kai" title="Configurar a Kai">⚙️</button></div>
        <div className="ai-msgs scroll">
          {!msgs.length && <div className="ai-hello">
            <motion.div className="ai-hello-ico" initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: .5 }}>💬</motion.div>
            <b>Oi{data.settings.userName ? `, ${data.settings.userName.split(' ')[0]}` : ''}! Eu sou a Kai.</b>
            <span className="muted">Toque num atalho ou escreva do seu jeito.</span>
            <div className="ai-presets">{CHIPS.map((l, i) => <motion.button key={l} className="chip" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .05 + i * .04 }} whileHover={{ y: -2 }} whileTap={{ scale: .95 }} onClick={() => ask(l)}>{l}</motion.button>)}</div>
          </div>}
          <AnimatePresence initial={false}>{msgs.map((m, mi) => <motion.div key={mi} className={`ai-msg ${m.role}`} initial={{ opacity: 0, y: 8, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}>
            {m.role === 'assistant' && <span className="ai-av"><KaiFace size={28} mood={m.sugestoes ? 'wow' : 'idle'} level={xp} /></span>}
            <div className="ai-col">
              <div className="ai-bubble">{m.role === 'assistant' ? <Markdown text={m.content} /> : m.content}</div>
              {m.role === 'assistant' && m.intent && m.pergunta && !m.voto && <div className="ai-vote"><button onClick={() => vote(mi, true)} title="Acertou">👍</button><button onClick={() => vote(mi, false)} title="Não era isso">👎</button>{m.ml && <small>palpite do modelo 🧠</small>}</div>}
              {m.cerebro && llmMode() === 'off' && <div className="ai-teach"><motion.button className="chip on" whileTap={{ scale: .95 }} onClick={() => ligarCerebro(mi)}>🧠 Ligar o cérebro e responder isso</motion.button></div>}
              {!!m.sugestoes?.length && <div className="ai-teach">{m.sugestoes.map(s => <motion.button key={s.id} className="chip" whileTap={{ scale: .95 }} onClick={() => teach(mi, s.id)}>{s.label}</motion.button>)}</div>}
              {!!m.acoes?.length && <div className={`ai-acts ${m.applied ? 'done' : ''}`}>
                {m.acoes.map((a, i) => <label key={i} className="ai-act"><input type="checkbox" disabled={m.applied} checked={checked[`${mi}:${i}`] !== false} onChange={e => setChecked(c => ({ ...c, [`${mi}:${i}`]: e.target.checked }))} /><span>{describe(data, a)}</span></label>)}
                {m.applied ? <div className="muted" style={{ fontSize: 12 }}>✓ Feito · Ctrl+Z para desfazer</div> : <Btn variant="sm primary" onClick={() => apply(mi)}><Icon n="check" s={14} /> {m.acoes.length === 1 ? 'Sim, pode fazer' : 'Fazer as selecionadas'}</Btn>}
              </div>}
            </div>
          </motion.div>)}</AnimatePresence>
          {typing && <div className="ai-msg assistant"><span className="ai-av"><KaiFace size={28} mood="think" level={xp} /></span><div className="ai-bubble ai-typing">{prog ? <span style={{ fontSize: 12 }}>{prog}</span> : <><i /><i /><i /></>}</div></div>}
          <div ref={end} />
        </div>
        {conv && <div className="conv-bar"><span className="conv-dot" />{ouvindo ? <span>{ouvindo === '…' ? 'Ouvindo… fale com a Kai' : ouvindo}</span> : <span className="muted">Kai falando…</span>}<button className="btn sm ghost" onClick={pararConversa}>Parar</button></div>}
        <form className="ai-input" onSubmit={e => { e.preventDefault(); ask(input) }}>
          <input ref={entrada} className="input" placeholder="Ex.: cria tarefa revisar OTIF sexta" value={input} onChange={e => setInput(e.target.value)} />
          <Btn variant="primary" disabled={!input.trim()}>Enviar</Btn>
          <button type="button" className={`btn conv-btn ${conv ? 'on' : ''}`} title={conv ? 'Parar conversa' : 'Conversar por voz (sem tocar em nada)'} onClick={async () => { if (conv) return pararConversa(); const { ditadoDoWindows } = await import('../lib/voice'); if (ditadoDoWindows(entrada.current)) { toast('🎤 Pode falar: o Windows escreve a mensagem. Depois aperte Enter.'); return } comecarConversa() }}>{conv ? '⏹' : '🎙️'}</button>
        </form>
      </div>

      <div className="ai-side">
        {(data.lembretes ?? []).some(l => !l.done) && <Card title="🔔 Próximos lembretes" sub={`${(data.lembretes ?? []).filter(l => !l.done).length}`}>
          <div className="ai-learned">{[...(data.lembretes ?? [])].filter(l => !l.done).sort((a, b) => a.at.localeCompare(b.at)).map(l => <div key={l.id} className="list-row">
            <span style={{ flex: 1 }}>{l.texto}<br /><small className="muted">{new Date(l.at).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></span>
            <button className="btn ghost icon sm" title="Cancelar lembrete" onClick={() => replaceAll({ ...data, lembretes: (data.lembretes ?? []).filter(x => x.id !== l.id) })}><Icon n="x" s={14} /></button></div>)}</div>
        </Card>}
        {hints.length > 0 && <Card title="A Kai percebeu 💡" sub="rotinas">
          <div className="kai-hints">{hints.map(h => <motion.div key={h.key} className="kai-hint" layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
            <span>Toda <b>{WDN[h.weekday]}</b> você faz <b>“{h.title}”</b> ({h.count}x). Quer que vire tarefa que se repete sozinha?</span>
            <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
              <Btn variant="sm ghost" onClick={() => setSettings({ kaiDismissed: [...(data.settings.kaiDismissed ?? []), h.key] })}>Agora não</Btn>
              <Btn variant="sm primary" onClick={() => { upsertTask({ title: h.title, repeat: 'semanal', due: nextWd(h.weekday), start: nextWd(h.weekday), projectId: h.projectId, priority: 'media', status: 'todo', tags: ['rotina'] }); setSettings({ kaiDismissed: [...(data.settings.kaiDismissed ?? []), h.key], kaiXp: xp + 3 }); play('chime'); toast(`Pronto! “${h.title}” toda ${WDN[h.weekday]} 🔁`) }}>Sim, criar</Btn>
            </div></motion.div>)}</div>
        </Card>}
        <Card title={`Nível ${lv.n} · ${lv.name}`} sub={`${xp} XP`}>
          <div className="kai-lv">
            <KaiFace size={64} mood="happy" level={xp} />
            <div style={{ flex: 1 }}>
              <div className="ai-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${lv.pct}%` }} transition={{ duration: .8, ease: [.2, .8, .2, 1] }} /></div>
              <small className="muted">{lv.next ? `Faltam ${lv.next.xp - xp} XP para ${lv.next.name} (ganha ${lv.next.item})` : 'Nível máximo! 🌟'}</small>
            </div>
          </div>
          <div className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Ela ganha XP a cada conversa (+1), ação feita (+3) e frase aprendida (+5). A cada nível, um acessório novo: {KAI_LEVELS.slice(1).map(l => l.item).join(', ')}.</div>
        </Card>
        <Card title="👗 Guarda-roupa da Kai" sub={`${achs.filter(a => a.got).length}/${achs.length} conquistas`}>
          <div className="kai-ward">
            <button className={`kai-outfit ${data.settings.kaiOutfit === 'nenhuma' || (!data.settings.kaiOutfit && !season()) ? 'on' : ''}`} onClick={() => setSettings({ kaiOutfit: 'nenhuma' })}><span className="ko-face"><OutfitPreview o="nenhuma" /></span><small>Sem roupa</small></button>
            {season() && <button className={`kai-outfit ${data.settings.kaiOutfit === season() || !data.settings.kaiOutfit ? 'on' : ''}`} onClick={() => setSettings({ kaiOutfit: season() })} title="Roupinha da estação — só nesta época!"><span className="ko-face"><OutfitPreview o={season()!} /></span><small>{OUTFITS[season()!]}</small><i>da estação ✨</i></button>}
            {achs.map(a => <button key={a.id} disabled={!a.got} title={a.got ? OUTFITS[a.outfit] : `${a.desc} (${a.progress})`} className={`kai-outfit ${data.settings.kaiOutfit === a.outfit ? 'on' : ''} ${a.got ? '' : 'locked'}`}
              onClick={() => { setSettings({ kaiOutfit: a.outfit }); play('pop') }}>
              <span className="ko-face">{a.got ? <OutfitPreview o={a.outfit} /> : <span className="ko-lock">🔒</span>}</span>
              <small>{a.got ? OUTFITS[a.outfit].replace(/ \S+$/, '') : a.progress}</small><i>{a.icon} {a.title}</i></button>)}
          </div>
        </Card>
      </div>
    </div>}
  </Page>
}

/** Cérebro rodando dentro do app do PC: baixa uma vez do GitHub (ou usa um arquivo já no PC). */
function CerebroPc() {
  const { toast } = useStore()
  const c = pcBrain()!
  const [st, setSt] = useState<CerebroEstado>()
  useEffect(() => { c.estado().then(setSt).catch(() => {}); return c.onEstado(setSt) }, [c])
  const mb = (b: number) => `${Math.round(b / 1048576)} MB`
  const baixar = () => c.baixar().then(e => { setSt(e); toast(e.pronto ? '🧠 Cérebro da Kai pronto — funciona até sem internet' : `🧠 ${e.erro || 'Não deu para baixar'}`) })
  const testar = () => { toast('🧠 Acordando o cérebro… (a primeira resposta demora uns segundos)'); c.conversar([{ role: 'user', content: 'Diga oi em uma frase curta.' }], { maxTokens: 40 }).then(r => toast(`🧠 ${r}`)).catch(e => toast(`🧠 ${erroAmigavel(e)}`)) }
  return <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
    <div className="muted" style={{ fontSize: 12.5 }}>Roda dentro do app, no processador do PC: {PC_BRAIN.nome}, {PC_BRAIN.tamanho}. Não precisa de placa de vídeo nem do Hugging Face, e nada sai do computador.</div>
    {!st ? null : st.baixando ? <><div className="bar"><i style={{ width: `${st.baixando.total ? st.baixando.feito / st.baixando.total * 100 : 3}%`, background: 'var(--accent)' }} /></div>
      <span className="muted" style={{ fontSize: 12 }}>Baixando do GitHub: {mb(st.baixando.feito)}{st.baixando.total ? ` de ${mb(st.baixando.total)}` : ''}. Pode continuar usando o app.</span></>
      : st.pronto ? <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}><span style={{ fontSize: 13 }}>✅ Cérebro instalado ({mb(st.bytes)}){st.carregado ? ' e acordado' : ''}</span><button className="btn sm ghost" onClick={testar}>Testar</button></div>
        : <div className="row wrap" style={{ gap: 8 }}><Btn variant="sm" onClick={baixar}>⬇ Baixar o cérebro (~1,3 GB, só uma vez)</Btn><button className="btn sm ghost" onClick={() => c.escolherArquivo().then(setSt)} title="Se a rede bloquear o download, copie o arquivo .gguf por pendrive ou pasta da rede">📂 Já tenho o arquivo</button></div>}
    {st?.erro && <span style={{ fontSize: 12, color: 'var(--warn)' }}>⚠ {st.erro}</span>}
  </div>
}

/** Liga o "cérebro grande" da Kai: modelo de linguagem no aparelho ou num servidor seu (URL). */
function Brain() {
  const { toast, data, setSettings } = useStore()
  const fatos = data.settings.kaiFatos ?? []
  const [mode, setMode] = useState<LlmMode>(llmMode()), [model, setModel] = useState(llmModel()), [key, setKey] = useState(''), [url, setUrl] = useState(serverUrl()), [srvModel, setSrvModel] = useState(serverModel()), [pct, setPct] = useState<number>()
  const pick = (m: LlmMode) => { setLlm({ mode: m }); setMode(llmMode()) }
  const [sem, setSem] = useState(semanticOn()), [idx, setIdx] = useState('')
  const indexar = () => { setIdx('Preparando…'); indexNotes(data, (a, b) => setIdx(`Lendo notas… ${a}/${b}`)).then(n => { setIdx(''); toast(`🔎 ${n} trechos das suas notas prontos para a Kai`) }).catch(e => { setIdx(''); setSemantic(false); setSem(false); logErro('busca por significado', e); toast(`🔎 ${erroAmigavel(e)}`) }) }
  const baixar = () => { setPct(0); loadLocal(p => setPct(p)).then(() => { setPct(undefined); toast('🧠 Cérebro da Kai pronto — funciona até sem internet') }).catch(e => { setPct(undefined); logErro("baixar cérebro", e); toast(`🧠 ${erroAmigavel(e)}`) }) }
  return <Card title="🧠 Cérebro grande" sub={mode === 'off' ? 'desligado' : mode === 'local' || mode === 'pc' ? 'no aparelho' : 'servidor local'}>
    <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>Deixa a Kai conversar como um GPT: entende qualquer frase, lê suas notas para responder (e cita de onde tirou), escreve, resume e explica.</div>
    <div className="row wrap" style={{ gap: 6 }}>{([['off', 'Desligado'], ['local', '📱 No aparelho (grátis)'], ['servidor', '🖥️ Servidor local (URL)']] as const).map(([k, l]) =>
      <button key={k} className={`chip ${mode === k || (k === 'local' && mode === 'pc') ? 'on' : ''}`} onClick={() => pick(k)}>{l}</button>)}</div>
    {mode === 'pc' && <CerebroPc />}
    {mode === 'local' && <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
      {!webgpuOk() && <div className="muted" style={{ fontSize: 12, color: 'var(--warn)' }}>⚠ Este aparelho/navegador não tem WebGPU — use no PC (Chrome/Edge) ou escolha Servidor local.</div>}
      <select className="input" value={model} onChange={e => { setModel(e.target.value); setLlm({ model: e.target.value }) }}>{LOCAL_MODELS.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}</select>
      {pct !== undefined ? <div className="bar"><i style={{ width: `${pct * 100}%`, background: 'var(--accent)' }} /></div>
        : <Btn variant="sm" onClick={baixar}>⬇ Baixar agora (use Wi-Fi)</Btn>}
    </div>}
    {mode === 'servidor' && <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
      <input className="input" inputMode="url" placeholder={SERVER_URL} value={url} onChange={e => setUrl(e.target.value)} onBlur={() => setLlm({ url })} aria-label="Endereço do servidor" />
      <input className="input" placeholder={SERVER_MODEL} value={srvModel} onChange={e => setSrvModel(e.target.value)} onBlur={() => setLlm({ serverModel: srvModel })} aria-label="Modelo" />
      <input className="input" type="password" autoComplete="off" placeholder={hasKey() ? 'Chave salva ✓ (digite para trocar)' : 'Chave (opcional)'} value={key} onChange={e => setKey(e.target.value)}
        onBlur={() => { if (key) { setLlm({ key }); setKey(''); toast('Chave salva só neste aparelho 🔒') } }} />
      <div className="muted" style={{ fontSize: 12 }}>Funciona com Ollama, LM Studio ou qualquer servidor compatível com a API do OpenAI. Ex.: instale o Ollama, rode <code>ollama pull {SERVER_MODEL}</code> e deixe o endereço padrão. No navegador ou celular, o Ollama precisa liberar o site: <code>OLLAMA_ORIGINS=*</code>.</div>
    </div>}
    <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
      <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={sem} onChange={e => { setSemantic(e.target.checked); setSem(e.target.checked); if (e.target.checked) indexar() }} /> 🔎 Busca por significado nas notas (~30 MB)</label>
      {sem && (idx ? <span className="muted" style={{ fontSize: 12 }}>{idx}</span> : <button className="btn sm ghost" onClick={indexar}>Reindexar</button>)}
    </div>
    <details className="adv" style={{ marginTop: 10 }}><summary>📌 O que a Kai lembra sobre você ({fatos.length})</summary>
      <div className="muted" style={{ fontSize: 12, margin: '4px 0' }}>Diga “lembre que …” no chat para ela guardar.</div>
      {fatos.map(f => <div key={f} className="row" style={{ justifyContent: 'space-between', gap: 8, padding: '3px 0', fontSize: 13 }}><span>{f}</span>
        <button className="btn sm ghost" onClick={() => setSettings({ kaiFatos: fatos.filter(x => x !== f) })}>✕</button></div>)}
    </details>
  </Card>
}
