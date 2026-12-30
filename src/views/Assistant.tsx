import { AbasKai } from '../components/AbasKai'
import { pegarAbaKai } from '../lib/nav'
import { erroAmigavel, logErro } from '../lib/diag'
import { semanticOn, setSemantic, indexNotes } from '../lib/rag'
import { hasKey, llmMode, llmModel, LOCAL_MODELS, setLlm, webgpuOk, loadLocal, serverUrl, serverModel, SERVER_URL, SERVER_MODEL, pcBrain, PC_BRAIN, type LlmMode } from '../lib/llm'
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../lib/store'
import { play } from '../lib/sound'
import { nomeDaMusica } from '../lib/musicas'
import { Btn, Card, Icon, Page } from '../components/ui'
import { Receipt } from '../components/Receipt'
import { KaiFace, kaiDo, kaiLevel, KAI_LEVELS, OutfitPreview } from '../components/Kai'
import { itensLigados, itensVisiveis, TROCADO_POR } from '../lib/niveis'
import { KaiChat } from '../components/KaiChat'
import { achievements, OUTFITS } from '../lib/wellbeing'
import { DO_TEMA, TEMAS_ROUPA, roupaDaKai, temaDaRoupa, type TemaRoupa } from '../lib/temasRoupa'
import { TRUQUES } from '../lib/truques'
import { TOTAL_SEGREDOS, segredoDoTema, temSegredo } from '../lib/segredos'
import { simboloDoTema } from '../lib/ornatos'
import { THEMES } from '../lib/temas'
import { abrirCarta } from '../lib/carta'
import { ITENS_LOJA, NOMES_CAT, itemEmUso, type CategoriaLoja } from '../lib/loja'
import { iso } from '../lib/date'
import { season } from '../lib/life'
import { ELEVEN_VOICES, elevenKey, setElevenKey, speak, stopSpeaking, vozesDoAparelho } from '../lib/speech'
import { styleProfile } from '../lib/plano'
import { pushAccuracy } from '../lib/kaiplus'
import { brainAccuracyAosPoucos, routineHints } from '../lib/kai'

/** Kai: assistente por regras que aprende com você e evolui com o uso. */
export default function Assistant() {
  const { data, replaceAll, setSettings, toast, upsertTask } = useStore()
  const hints = routineHints(data, data.settings.kaiDismissed ?? [])
  const WDN = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
  const nextWd = (wd: number) => { const x = new Date(); x.setDate(x.getDate() + (((wd - x.getDay()) + 7) % 7 || 7)); return iso(x) }
  const [rc, setRc] = useState(false)
  const segredos = (data.settings.kaiSegredos ?? []).filter(temSegredo)
  const mostrar = (a: Parameters<typeof kaiDo>[0]) => {
    const kai = document.querySelector('.ai-topo'); if (kai && kai.getBoundingClientRect().top < 60) kai.scrollIntoView({ block: 'center', behavior: 'smooth' }) // no celular a Kai fica lá em cima
    kaiDo(a)
  }
  const [aba, setAba] = useState<'conversa' | 'config'>(pegarAbaKai)
  const taught = data.settings.kai ?? []
  const auto = data.settings.kaiAuto ?? []
  const memory = [...taught, ...auto.map(a => ({ ...a, peso: 1 }))]
  const xp = data.settings.kaiXp ?? 0
  const [acc, setAcc] = useState<number | string>('…')
  // medir o acerto é pesado: uma vez por dia (com a conversa já aberta) ou na aba Configurar, sempre aos poucos
  useEffect(() => {
    const h = data.settings.kaiHist ?? [], medidoHoje = h[h.length - 1]?.d === iso(new Date())
    if (aba !== 'config' && medidoHoje) return
    let parou = false
    const t = setTimeout(() => void brainAccuracyAosPoucos(memory, () => parou).then(a => { if (a !== null) setAcc(a) }), aba === 'config' ? 600 : 6000); return () => { parou = true; clearTimeout(t) }
  }, [taught.length, auto.length, aba]) // eslint-disable-line react-hooks/exhaustive-deps
  const lv = kaiLevel(xp)
  const itensOff = data.settings.kaiItensOff ?? [], itensOn = data.settings.kaiItensOn ?? []
  const ligados = itensLigados(lv.n, itensOff, itensOn), visiveis = itensVisiveis(lv.n, itensOff, itensOn)
  const trocarItem = (id: string, ganhou: boolean) => {
    const on = itensOn.filter(x => x !== id), off = itensOff.filter(x => x !== id)
    setSettings(ligados.has(id) ? { kaiItensOn: on, kaiItensOff: ganhou ? [...off, id] : off } : { kaiItensOn: ganhou ? on : [...on, id], kaiItensOff: off }); play('pop')
  }
  const secoes = data.settings.kaiSecoes ?? []
  const dobra = (id: string) => ({ aberta: secoes.includes(id), trocar: () => setSettings({ kaiSecoes: secoes.includes(id) ? secoes.filter(x => x !== id) : [...secoes, id] }) })
  const voz = data.settings.kaiVoz ?? 'off'
  const [key, setKey] = useState(elevenKey())
  const hist = data.settings.kaiHist ?? []
  // guarda a nota de acerto do dia (para o gráfico de evolução)
  useEffect(() => { if (typeof acc === 'number' && hist[hist.length - 1]?.a !== acc) setSettings({ kaiHist: pushAccuracy(hist, acc) }) }, [acc]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopSpeaking(), [])
  const achs = achievements(data)
  const vestida = roupaDaKai(data.settings.theme, data.settings.kaiOutfit ?? season() ?? undefined, !data.settings.kaiOutfit)
  const perfil = data.settings.kaiImitar !== false ? styleProfile(data.settings.kaiFrases ?? []) : null

  return <Page>
    <Receipt open={rc} close={() => setRc(false)} />
    <div className="head kai-head"><div><h1>Kai</h1><p>Peça do seu jeito: ela entende e faz.</p></div><div className="sp" />
      <button className="btn ghost sm" aria-label="Dançar" onClick={() => kaiDo('dance')} title={`A Kai dança “${nomeDaMusica(data.settings.theme)}”, a música deste tema (dois cliques nela também)`}>💃<span className="kai-danca-t"> Dançar</span></button>
      <AbasKai aba={aba} mudar={setAba} /></div>
    {aba === 'config' ? <div className="col-rola"><div className="ai-conf">
        <Brain />
        <Card title="💬 Jeito de responder" sub={{ curto: 'curtinho', normal: 'normal', detalhado: 'detalhado' }[data.settings.kaiEstilo ?? 'normal']}>
          <div className="row wrap" style={{ gap: 6 }}>{([['curto', '⚡ Curtinho'], ['normal', 'Normal'], ['detalhado', '📖 Detalhado']] as const).map(([k, l]) =>
            <button key={k} className={`chip ${(data.settings.kaiEstilo ?? 'normal') === k ? 'on' : ''}`} onClick={() => setSettings({ kaiEstilo: k })}>{l}</button>)}</div>
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>{([['auto', '🕗 Automático'], ['trabalho', '💼 Sempre séria'], ['divertida', '🎈 Sempre divertida']] as const).map(([k, l]) =>
            <button key={k} className={`chip ${(data.settings.kaiJeito ?? 'auto') === k ? 'on' : ''}`} onClick={() => setSettings({ kaiJeito: k })} title={k === 'auto' ? 'Séria em dia útil das 8h às 18h, divertida fora disso' : undefined}>{l}</button>)}</div>
          <label className="list-row" style={{ cursor: 'pointer', marginTop: 8 }}><input type="checkbox" checked={!!data.settings.eiKai} onChange={e => setSettings({ eiKai: e.target.checked || undefined })} />
            <span style={{ fontSize: 13 }}>🎙️ “Ei, Kai”: com o app aberto, é só chamar (“Ei, Kai, o que tenho hoje?”). O microfone fica ligado escutando só isso.</span></label>
          <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={!!data.settings.manterCerebro} onChange={e => setSettings({ manterCerebro: e.target.checked || undefined })} />
            <span style={{ fontSize: 13 }}>⚡ Deixar o cérebro local carregado quando o PC estiver parado (responde mais rápido, usa mais memória)</span></label>
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}><span className="muted" style={{ fontSize: 12.5 }}>Personalidade:</span>{([[undefined, 'Do meu jeito'], ['animada', '🎉 Animada'], ['calma', '🍃 Calma'], ['direta', '🎯 Direta']] as const).map(([k, l]) =>
            <button key={l} className={`chip ${data.settings.kaiPersona === k ? 'on' : ''}`} onClick={() => setSettings({ kaiPersona: k })}>{l}</button>)}</div>
          <label className="list-row" style={{ cursor: 'pointer', marginTop: 8 }}><input type="checkbox" checked={data.settings.kaiImitar !== false} onChange={e => setSettings({ kaiImitar: e.target.checked })} />
            <span style={{ fontSize: 13 }}>🪞 Aprender o meu jeito de escrever{perfil ? ` — ela notou: ${[perfil.curto ? 'frases curtas' : 'frases completas', perfil.informal ? 'informal' : perfil.formal ? 'formal' : '', perfil.emoji ? 'com emoji' : 'sem emoji'].filter(Boolean).join(', ')}` : ' (precisa de umas 5 mensagens)'}</span></label>
        </Card>
        <Card title="🔊 Voz da Kai" sub={voz === 'off' ? 'desligada' : voz === 'elevenlabs' ? 'ElevenLabs' : 'voz do aparelho'}>
          <div className="row wrap" style={{ gap: 6 }}>{([['off', 'Muda'], ['navegador', 'Voz do aparelho (grátis)'], ['elevenlabs', 'ElevenLabs']] as const).map(([k, l]) =>
            <button key={k} className={`chip ${voz === k ? 'on' : ''}`} onClick={() => setSettings({ kaiVoz: k })}>{l}</button>)}</div>
          {voz === 'navegador' && vozesDoAparelho().length > 1 && <select className="input" style={{ marginTop: 10 }} value={data.settings.vozAparelho ?? ''} onChange={e => setSettings({ vozAparelho: e.target.value || undefined })} aria-label="Voz do aparelho">
            <option value="">A Kai escolhe</option>{vozesDoAparelho().map(v => <option key={v} value={v}>{v}</option>)}</select>}
          {voz === 'elevenlabs' && <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            <input className="input" type="password" placeholder="Sua chave da ElevenLabs (xi-api-key)" value={key} onChange={e => setKey(e.target.value)} onBlur={() => { setElevenKey(key); if (key) toast('Chave salva só neste aparelho 🔒') }} autoComplete="off" />
            <select className="input" value={data.settings.kaiVozId ?? ELEVEN_VOICES[0].id} onChange={e => setSettings({ kaiVozId: e.target.value })} aria-label="Voz">{ELEVEN_VOICES.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}</select>
            <small className="muted">Chave grátis em elevenlabs.io → API Keys. Fica só neste aparelho.</small>
          </div>}
          {voz !== 'off' && <Btn variant="sm" onClick={async () => { const r = await speak(`Oi${data.settings.userName ? ', ' + data.settings.userName.split(' ')[0] : ''}! Eu sou a Kai. Bora organizar o dia?`, voz, data.settings.kaiVozId); if (r === 'fallback') toast('A ElevenLabs não respondeu — usei a voz do aparelho') }} style={{ marginTop: 10 }}>▶ Testar voz</Btn>}
        </Card>
        <Card title="🔔 A Kai avisa sozinha" sub={data.settings.kaiAvisaPrazos === false ? 'desligado' : 'ligado'}>
          <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={data.settings.kaiAvisaPrazos !== false} onChange={e => setSettings({ kaiAvisaPrazos: e.target.checked })} />
            <span style={{ fontSize: 13 }}>Com o app aberto, ela avisa 10 min antes de cada compromisso, sugere uma tarefa rápida quando sobra um tempinho entre reuniões, avisa às 11h se tiver coisa atrasada, às 16h se ainda faltar entrega de hoje, comemora dia produtivo e faz o resumo às 18h.{voz === 'off' ? ' Ligue a voz acima para ela falar.' : ' Ela fala em voz alta.'}</span></label>
          <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={!!data.settings.kaiLembraPausa} onChange={e => setSettings({ kaiLembraPausa: e.target.checked })} />
            <span style={{ fontSize: 13 }}>💧 Lembrar de água e alongar às 10h, 14h e 16h</span></label>
          {window.kairotecDesktop && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>⌨️ No PC, <b>Ctrl+Alt+J</b> abre a conversa com a Kai por cima de qualquer tela, mesmo com o app minimizado.</div>}
        </Card>
        <Card title="📈 Evolução do acerto" sub={hist.length ? `${hist[hist.length - 1].a}% hoje` : ''}>
          {hist.length < 2 ? <div className="muted" style={{ fontSize: 13 }}>Volte amanhã para ver a curva — a Kai mede o próprio acerto todo dia.</div> :
            <svg viewBox="0 0 300 80" className="kai-spark" role="img" aria-label={`Acerto de ${hist[0].a}% para ${hist[hist.length - 1].a}%`}>
              {(() => { const xs = hist.map((h, i) => [10 + i * 280 / Math.max(1, hist.length - 1), 70 - h.a * .6] as const), d = xs.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
                return <><path d={`${d} L${xs[xs.length - 1][0]} 72 L10 72Z`} fill="var(--accent-soft)" /><motion.path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1 }} />
                  {xs.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.6" fill="var(--accent)"><title>{hist[i].d}: {hist[i].a}%</title></circle>)}</> })()}
            </svg>}
        </Card>
    </div></div> : <div className="ai">
      <KaiChat onConfig={() => setAba('config')} onRecibo={() => setRc(true)} />

      <div className="ai-side">
        {(data.lembretes ?? []).some(l => !l.done) && <Card title="🔔 Próximos lembretes" sub={`${(data.lembretes ?? []).filter(l => !l.done).length}`}>
          <div className="ai-learned">{[...(data.lembretes ?? [])].filter(l => !l.done).sort((a, b) => a.at.localeCompare(b.at)).map(l => <div key={l.id} className="list-row">
            <span style={{ flex: 1 }}>{l.texto}<br /><small className="muted">{l.lugar ? `📍 ao chegar em ${data.settings.lugares?.find(g => g.id === l.lugar)?.nome ?? 'lugar apagado'}` : new Date(l.at).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></span>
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
          <div className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Ela ganha XP a cada conversa (+1), ação feita (+3) e frase aprendida (+5). A cada nível, ela põe um acessório novo sozinha.</div>
        </Card>
        <Dobra titulo="🎀 Acessórios da Kai" sub={`${ligados.size} em uso · tudo livre`} {...dobra('itens')}>
          <div className="row wrap" style={{ gap: 6, alignItems: 'center' }}><small className="muted" style={{ flex: '1 1 160px' }}>Toque para pôr ou tirar, em qualquer nível.</small>
            {ligados.size > 0 ? <button className="btn sm ghost" onClick={() => setSettings({ kaiItensOn: [], kaiItensOff: KAI_LEVELS.slice(1, lv.n).map(l => l.id) })}>Tirar todos</button>
              : lv.n > 1 && <button className="btn sm ghost" onClick={() => setSettings({ kaiItensOff: [] })}>Pôr os do nível</button>}</div>
          <ol className="kai-trilha">{KAI_LEVELS.slice(1).map((l, i) => {
            const on = ligados.has(l.id), novo = KAI_LEVELS.find(x => x.id === TROCADO_POR[l.id])
            return <li key={l.id} className={on ? 'ok' : 'off'}><button aria-pressed={on} onClick={() => trocarItem(l.id, lv.n >= i + 2)}>
              <span aria-hidden>{l.icone}</span><b>{l.item[0].toUpperCase() + l.item.slice(1)}</b><small>nível {i + 2} · {!on ? 'pôr' : visiveis.has(l.id) ? 'em uso' : `trocado por ${novo?.item}`}</small></button></li> })}</ol>
        </Dobra>
        <Dobra titulo="👗 Guarda-roupa da Kai" sub="roupas e fantasias · tudo livre" {...dobra('roupas')}>
          <div className="kai-ward">
            <button className={`kai-outfit ${!vestida ? 'on' : ''}`} onClick={() => setSettings({ kaiOutfit: 'nenhuma' })}><span className="ko-face"><OutfitPreview o="nenhuma" /></span><small>Sem roupa</small></button>
            {season() && <button className={`kai-outfit ${vestida === season() ? 'on' : ''}`} onClick={() => setSettings({ kaiOutfit: season() })} title="Roupinha da estação — só nesta época!"><span className="ko-face"><OutfitPreview o={season()!} /></span><small>{OUTFITS[season()!]}</small><i>da estação ✨</i></button>}
            {achs.map(a => { const tm = temaDaRoupa(a.outfit); return <div key={a.id} className="ko-wrap">
              <button title={`${OUTFITS[a.outfit]} · ${a.got ? 'conquista feita!' : `${a.desc} (${a.progress})`}`} className={`kai-outfit ${vestida === a.outfit ? 'on' : ''}`}
                onClick={() => { setSettings({ kaiOutfit: a.outfit }); play('pop') }}>
                <span className="ko-face"><OutfitPreview o={a.outfit} /></span>
                <small>{OUTFITS[a.outfit].replace(/ \S+$/, '')}</small><i>{a.got ? '🏆' : a.icon} {a.title}</i></button>
              {tm && <button className={`ko-tema-b ${data.settings.theme === tm.id ? 'on' : ''}`} onClick={() => { setSettings({ theme: tm.id, kaiOutfit: DO_TEMA, temaAuto: undefined }); play('chime') }} title={`Usar o tema ${tm.name} (a Kai já vem vestida)`}>🎨 {tm.name}</button>}
            </div> })}
          </div>
          {([['🔮 Místicas', t => t.mistico], ['🎭 Fantasias', t => t.fantasia]] as [string, (t: TemaRoupa) => boolean | undefined][]).map(([nome, da]) => <Fragment key={nome}><b className="ko-sub">{nome}</b>
          <div className="kai-ward">
            {TEMAS_ROUPA.filter(da).map(t => <div key={t.id} className="ko-wrap">
              <button title={OUTFITS[t.roupa]} className={`kai-outfit ${vestida === t.roupa ? 'on' : ''}`} onClick={() => { setSettings({ kaiOutfit: t.roupa }); play('pop') }}>
                <span className="ko-face"><OutfitPreview o={t.roupa} /></span><small>{OUTFITS[t.roupa].replace(/ \S+$/, '')}</small></button>
              <button className={`ko-tema-b ${data.settings.theme === t.id ? 'on' : ''}`} onClick={() => { setSettings({ theme: t.id, kaiOutfit: DO_TEMA, temaAuto: undefined }); play('chime') }} title={`Usar o tema ${t.name} (a Kai já vem vestida)`}>🎨 {t.name}</button>
            </div>)}
          </div></Fragment>)}
        </Dobra>
        <Dobra titulo="🪄 Truques da Kai" sub={`${TRUQUES.length} truques mágicos · toque para ver`} {...dobra('truques')}>
          <small className="muted">Ela também faz sozinha de vez em quando, ou quando você pede “faz um truque”.</small>
          <div className="truques"><button className="loja-i" onClick={abrirCarta}><span className="loja-e">🎴</span><small>Carta do dia</small></button>{TRUQUES.map(t => <button key={t.id} className="loja-i" onClick={() => mostrar(t.id)}><span className="loja-e">{t.icone}</span><small>{t.nome}</small></button>)}</div>
          <div className="loja-ct" style={{ marginTop: 14 }}><b>🤫 Truques secretos</b><small className="muted">{segredos.length} de {TOTAL_SEGREDOS}</small></div>
          <small className="muted">{segredos.includes(data.settings.theme) ? `Neste tema: “${segredoDoTema(data.settings.theme).nome}”. Troque de tema para achar outro.` : 'Cada tema esconde um. Segure a Kai por 2 segundos para descobrir o deste.'}</small>
          {segredos.includes(data.settings.theme) && <Btn variant="sm" onClick={() => mostrar('segredo')}>Ver de novo</Btn>}
          {segredos.length > 0 && <div className="segredos" role="list" aria-label="Segredos descobertos">{segredos.map(id => <span key={id} role="listitem" title={`${THEMES.find(t => t.id === id)?.name}: ${segredoDoTema(id).nome}`}>
            <svg width="24" height="24" viewBox="-13 -13 26 26" aria-hidden dangerouslySetInnerHTML={{ __html: simboloDoTema(id) }} /><small>{segredoDoTema(id).nome}</small></span>)}</div>}
        </Dobra>
        <Dobra titulo="🛍️ Lojinha da Kai" sub="bichinhos, brilhos, sons e fundos · tudo livre" {...dobra('loja')}>
          {(Object.keys(NOMES_CAT) as CategoriaLoja[]).map(cat => { const emUso = itemEmUso(data, cat)?.id; return <div key={cat} className="loja-cat">
            <div className="loja-ct"><b>{NOMES_CAT[cat]}</b>{emUso && <button className="link" onClick={() => setSettings({ lojaUso: { ...data.settings.lojaUso, [cat]: undefined } })}>tirar</button>}</div>
            <div className="loja-g">{ITENS_LOJA.filter(i => i.cat === cat).map(i => <button key={i.id} className={`loja-i ${emUso === i.id ? 'on' : ''}`} aria-pressed={emUso === i.id} title={i.desc}
              onClick={() => { setSettings({ lojaUso: { ...data.settings.lojaUso, [cat]: emUso === i.id ? undefined : i.id } }); play('pop') }}>
              <span className="loja-e">{i.icone}</span><small>{i.nome}</small><i>{emUso === i.id ? 'usando' : 'usar'}</i></button>)}</div>
          </div> })}
        </Dobra>
      </div>
    </div>}
  </Page>
}

/** Cartão que abre e fecha (a escolha fica salva). Fechado, o conteúdo nem é desenhado. */
function Dobra({ titulo, sub, aberta, trocar, children }: { titulo: string; sub: string; aberta: boolean; trocar: () => void; children: ReactNode }) {
  return <section className="card dobra"><button className="dobra-h" aria-expanded={aberta} onClick={trocar}><span><b>{titulo}</b><small>{sub}</small></span><i aria-hidden>›</i></button>{aberta && <div className="card-b">{children}</div>}</section>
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
  const memorias = data.settings.kaiMemorias ?? []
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
    <details className="adv" style={{ marginTop: 10 }}><summary>🗂️ Conversas que a Kai lembra ({memorias.length})</summary>
      <div className="muted" style={{ fontSize: 12, margin: '4px 0' }}>Quando você começa uma conversa nova (🧹) ou fica um tempo sem falar, ela guarda um resumo e usa nas próximas respostas.</div>
      {memorias.map((f, i) => <div key={i} className="row" style={{ justifyContent: 'space-between', gap: 8, padding: '3px 0', fontSize: 13 }}><span>{f}</span>
        <button className="btn sm ghost" onClick={() => setSettings({ kaiMemorias: memorias.filter((_, j) => j !== i) })} aria-label="Esquecer">✕</button></div>)}
    </details>
    <details className="adv" style={{ marginTop: 10 }}><summary>📌 O que a Kai lembra sobre você ({fatos.length})</summary>
      <div className="muted" style={{ fontSize: 12, margin: '4px 0' }}>Diga “lembre que …” no chat para ela guardar.</div>
      {fatos.map(f => <div key={f} className="row" style={{ justifyContent: 'space-between', gap: 8, padding: '3px 0', fontSize: 13 }}><span>{f}</span>
        <button className="btn sm ghost" onClick={() => setSettings({ kaiFatos: fatos.filter(x => x !== f) })}>✕</button></div>)}
    </details>
  </Card>
}
