import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { APK_URL } from '../lib/native'
import { useStore } from '../lib/store'
import { Btn, Card, Icon } from './ui'
import { isDesktop, syncOutlook, syncIcsUrl } from '../lib/integrations'
import { MsAccount } from './MsAccount'
import { pairCode, applyPairCode, syncConnected, pullSync } from '../lib/cloudsync'
import { Ic } from './Ic'

const WEB_URL = (import.meta.env.VITE_WEB_URL as string | undefined) ?? `${location.origin}${import.meta.env.BASE_URL}`

const ago = (iso?: string) => {
  if (!iso) return 'nunca'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : `há ${Math.round(m / 60)}h`
}

/** Conexões: Outlook, celular (QR), Notion e opções do app de desktop. */
/** parte: 'celular' = só o cartão do celular (fica em Sincronizar e nuvem); 'resto' = Outlook, Notion e app de desktop */
export function Connections({ parte }: { parte?: 'celular' | 'resto' } = {}) {
  const { data, replaceAll, setSettings, toast } = useStore()
  const s = data.settings, desk = isDesktop()
  const [busy, setBusy] = useState<string | null>(null)
  const [qr, setQr] = useState<string>()
  const [code, setCode] = useState('')
  const [ics, setIcs] = useState(s.icsUrl ?? '')
  const [gIcs, setGIcs] = useState(s.googleIcs ?? '')
  const [prefs, setPrefs] = useState<{ startup?: boolean; tray?: boolean; version?: string; widgetManha?: boolean }>({})
  useEffect(() => { window.kairotecDesktop?.prefs().then(setPrefs) }, [])

  const run = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn() } catch (e) { toast((e as Error).message) } finally { setBusy(null) } }
  const outlookNow = () => run('outlook', async () => {
    const r = await syncOutlook(data)
    if (r.error) { toast(r.error); return }
    replaceAll(r.data!); toast(`Outlook sincronizado · ${r.count} compromissos`)
  })
  const outlookEvents = data.events.filter(e => e.source === 'outlook').length
  const icsEvents = data.events.filter(e => e.source === 'ics').length

  return <>
    {parte !== 'celular' && <><Card title="Outlook" sub={desk ? (s.outlookAuto ? `automático · ${ago(s.lastOutlookSync)}` : '') : 'no app de desktop'}>
      {desk ? <>
        <div className="list-row"><span className="cx-ic"><Ic n="calendar" /></span><div style={{ flex: 1 }}><b>Agenda do Outlook deste computador</b>
          <div className="muted" style={{ fontSize: 12 }}>Lê direto do Outlook instalado — sem senha e sem precisar da TI. Traz de 7 dias atrás até 90 dias à frente, incluindo reuniões que se repetem. {outlookEvents ? `${outlookEvents} compromissos sincronizados.` : ''}</div></div>
          <Btn variant="sm" disabled={busy === 'outlook'} onClick={outlookNow}>{busy === 'outlook' ? 'Lendo…' : 'Sincronizar agora'}</Btn></div>
        <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={!!s.outlookAuto} onChange={e => { setSettings({ outlookAuto: e.target.checked }); if (e.target.checked) outlookNow() }} />
          <div style={{ flex: 1 }}><b>Sincronizar sozinho a cada 15 minutos</b><div className="muted" style={{ fontSize: 12 }}>As reuniões aparecem no Calendário, no "Seu dia" e nos lembretes. Você pode ligar cada uma a um projeto.</div></div></label>
      </> : <div className="muted" style={{ fontSize: 13 }}>Automático só no app do PC. Aqui, use a assinatura de link abaixo ou importe um arquivo .ics.</div>}
      <AgendaParaAssinar />
      <div className="list-row" style={{ alignItems: 'flex-start' }}><span className="cx-ic"><Ic n="link" /></span><div style={{ flex: 1 }}><b>Assinar link de calendário (.ics)</b>
        <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>Para o "novo Outlook" ou Outlook na web: Configurações → Calendário → Calendários compartilhados → <i>Publicar um calendário</i> → copie o link ICS. Atualiza a cada 30 min. {icsEvents ? `${icsEvents} eventos.` : ''}</div>
        <div className="row"><input className="input" placeholder="https://outlook.office365.com/owa/calendar/…/calendar.ics" value={ics} onChange={e => setIcs(e.target.value)} />
          <Btn variant="sm" disabled={!ics.trim() || busy === 'ics'} onClick={() => run('ics', async () => { const r = await syncIcsUrl(data, ics); if (r.error) { toast(r.error); return } replaceAll({ ...r.data!, settings: { ...r.data!.settings, icsUrl: ics.trim() } }); toast(`${r.count} eventos do link`) })}>{busy === 'ics' ? '…' : 'Assinar'}</Btn>
          {s.icsUrl && <Btn variant="sm ghost" onClick={() => { replaceAll({ ...data, events: data.events.filter(e => e.source !== 'ics'), settings: { ...s, icsUrl: undefined } }); setIcs(''); toast('Assinatura removida') }}>Remover</Btn>}
        </div></div></div>
      <div className="list-row" style={{ alignItems: 'flex-start' }}><span className="cx-ic"><Ic n="calendar-range" /></span><div style={{ flex: 1 }}><b>Google Agenda</b>
        <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>No computador, abra calendar.google.com → <Ic n="settings" /> Configurações → clique na sua agenda (à esquerda) → role até <i>“Endereço secreto no formato iCal”</i> → copie e cole aqui. Atualiza a cada 30 min. {data.events.filter(e => e.source === 'google').length ? `${data.events.filter(e => e.source === 'google').length} eventos.` : ''}</div>
        <div className="row"><input className="input" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" value={gIcs} onChange={e => setGIcs(e.target.value)} />
          <Btn variant="sm" disabled={!gIcs.trim() || busy === 'g'} onClick={() => run('g', async () => { const r = await syncIcsUrl(data, gIcs, 'google'); if (r.error) { toast(r.error); return } replaceAll({ ...r.data!, settings: { ...r.data!.settings, googleIcs: gIcs.trim() } }); toast(`Google Agenda: ${r.count} eventos ✓`) })}>{busy === 'g' ? '…' : 'Assinar'}</Btn>
          {s.googleIcs && <Btn variant="sm ghost" onClick={() => { replaceAll({ ...data, events: data.events.filter(e => e.source !== 'google'), settings: { ...s, googleIcs: undefined } }); setGIcs(''); toast('Google Agenda removida') }}>Remover</Btn>}
        </div></div></div>
    </Card>
    <MsAccount /></>}

    {parte !== 'resto' && <Card title="Celular" sub={syncConnected() ? '● sincronização ligada' : ''}>
      {syncConnected() ? <>
        <div className="list-row" style={{ alignItems: 'flex-start' }}><span className="cx-ic"><Ic n="smartphone" /></span><div style={{ flex: 1 }}><b>Conectar o celular com um código</b>
          <div className="muted" style={{ fontSize: 12 }}>Gere o código, aponte a câmera do celular para o QR e toque no link: o Kairotec abre no celular já com tudo seu. Depois, no celular: menu → <i>Adicionar à tela inicial</i>.</div></div>
          <Btn variant="sm primary" onClick={async () => { if (qr) { setQr(undefined); return } const c = pairCode(); if (!c) return; setCode(c); const QRCode = (await import('qrcode')).default; setQr(await QRCode.toDataURL(`${WEB_URL}#conectar=${c}`, { margin: 1, width: 260, color: { dark: '#1a120d', light: '#fffbff' } })) }}>{qr ? 'Esconder' : 'Gerar código'}</Btn></div>
        <AnimatePresence>{qr && <motion.div className="pair" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
          <img src={qr} alt="QR code para conectar o celular" width={200} height={200} />
          <div><b>Ou digite no celular</b><div className="muted" style={{ fontSize: 12, margin: '4px 0 8px' }}>Ajustes → Sincronizar e nuvem → "Tenho um código"</div>
            <code className="pair-code">{code}</code>
            <Btn variant="sm" onClick={() => { navigator.clipboard.writeText(code); toast('Código copiado') }}>Copiar código</Btn>
            <div className="muted" style={{ fontSize: 11, marginTop: 8 }}><Ic n="triangle-alert" /> O código dá acesso aos seus dados — mostre só nos seus aparelhos.</div></div>
        </motion.div>}</AnimatePresence>
      </> : <div className="muted" style={{ fontSize: 13 }}>Primeiro ligue a <b>sincronização</b> acima. Depois é só gerar o código aqui.</div>}
      <div className="list-row"><span className="cx-ic"><Ic n="key-round" /></span><div style={{ flex: 1 }}><b>Tenho um código</b><div className="muted" style={{ fontSize: 12 }}>Cole o código gerado no outro aparelho.</div></div></div>
      <div className="row"><input className="input" placeholder="KT1.…" onKeyDown={async e => {
        if (e.key !== 'Enter') return
        if (!applyPairCode(e.currentTarget.value)) { toast('Código inválido'); return }
        const remote = await pullSync(data).catch(() => undefined); if (remote) replaceAll(remote)
        toast('Conectado: seus dados chegaram'); e.currentTarget.value = ''
      }} /></div>
      <div className="list-row"><span className="cx-ic"><Ic n="smartphone" /></span><div style={{ flex: 1 }}><b>App Android (APK)</b><div className="muted" style={{ fontSize: 12 }}>Instale por cima do antigo para pegar ícone, widget e botão voltar novos.</div></div>
        <a className="btn sm" href={APK_URL} target="_blank" rel="noreferrer">Baixar APK</a></div>
    </Card>}

    {parte !== 'celular' && <>{desk && <Card title="App de desktop" sub={prefs.version ? `versão ${prefs.version}` : ''}>
      <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={!!prefs.startup} onChange={async e => setPrefs(await window.kairotecDesktop!.prefs({ startup: e.target.checked }))} />
        <div style={{ flex: 1 }}><b>Abrir junto com o Windows</b><div className="muted" style={{ fontSize: 12 }}>Inicia minimizado na bandeja, perto do relógio.</div></div></label>
      <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={prefs.tray !== false} onChange={async e => setPrefs(await window.kairotecDesktop!.prefs({ tray: e.target.checked }))} />
        <div style={{ flex: 1 }}><b>Fechar = esconder na bandeja</b><div className="muted" style={{ fontSize: 12 }}>O app continua rodando para lembretes e sincronização. Para sair: botão direito no ícone → Sair.</div></div></label>
      {window.kairotecDesktop?.widget && <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={prefs.widgetManha !== false} onChange={async e => { await window.kairotecDesktop!.widget!({ manha: e.target.checked }); setPrefs(await window.kairotecDesktop!.prefs()) }} />
        <div style={{ flex: 1 }}><b>Recibo do dia no canto da tela, toda manhã</b><div className="muted" style={{ fontSize: 12 }}>A impressorinha aparece fixa no canto direito na primeira vez que o PC liga depois das 6h. O ✕ esconde até o dia seguinte; o <Ic n="pin" /> deixa por cima das janelas.</div></div>
        <Btn variant="sm" onClick={e => { e.preventDefault(); void window.kairotecDesktop!.widget!({ mostrar: true }) }}>Mostrar agora</Btn></label>}
      <div className="list-row"><Icon n="bolt" /><div style={{ flex: 1 }}><b>Atalho de qualquer lugar: Ctrl + Alt + K</b><div className="muted" style={{ fontSize: 12 }}>Abre a criação rápida mesmo com o app minimizado.</div></div></div>
      <div className="list-row"><Icon n="bolt" /><div style={{ flex: 1 }}><b>Tarefa rápida por cima de tudo: Ctrl + Alt + T</b><div className="muted" style={{ fontSize: 12 }}>Abre uma janelinha no meio da tela, em qualquer programa. Escreva e dê Enter: a tarefa vai para o app sem ele aparecer.</div></div></div>
      <label className="list-row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={!!s.teclasMidia} onChange={e => setSettings({ teclasMidia: e.target.checked || undefined })} />
        <div style={{ flex: 1 }}><b>Teclas de mídia controlam o foco</b><div className="muted" style={{ fontSize: 12 }}><Ic n="play" />/<Ic n="pause" /> começa ou para o cronômetro na última tarefa em que você focou; <Ic n="square-stop" /> para. Enquanto ligado, essas teclas deixam de pausar a música dos outros apps.</div></div></label>
    </Card>}
  </>}
  </>
}

/** O contrário: a agenda do Kairotec como link .ics para assinar no celular ou no Outlook (só leitura). */
function AgendaParaAssinar() {
  const { data, toast } = useStore()
  const [link, setLink] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [ligado, setLigado] = useState(false)
  useEffect(() => { void import('../lib/icsAssinar').then(m => setLigado(m.icsLigado())) }, [])
  // com o link ligado, atualiza o arquivo de hora em hora enquanto o app está aberto
  useEffect(() => { if (!ligado) return; const vai = () => void import('../lib/icsAssinar').then(m => m.publicarIcs(data)).catch(() => {}); const i = setInterval(vai, 36e5); return () => clearInterval(i) }, [ligado]) // eslint-disable-line react-hooks/exhaustive-deps
  const gerar = async () => { setOcupado(true); try { const m = await import('../lib/icsAssinar'); const l = await m.publicarIcs(data); if (!l) { toast('Ligue a sincronização com o GitHub primeiro (Ajustes → Sincronizar e nuvem)'); return } setLink(l); setLigado(true); try { await navigator.clipboard.writeText(l) } catch { /* mostra na tela */ } toast('📅 Link copiado: cole em “Adicionar calendário por URL” no celular ou no Outlook') } catch (e) { toast((e as Error).message) } finally { setOcupado(false) } }
  return <div className="list-row" style={{ alignItems: 'flex-start' }}><span className="cx-ic"><Ic n="upload" /></span><div style={{ flex: 1 }}><b>Sua agenda como link para assinar</b>
    <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>Eventos e prazos do Kairotec num link .ics (só leitura) para o calendário do celular, Google Agenda ou Outlook. Fica num Gist secreto da sua conta e se atualiza sozinho com o app aberto.</div>
    {link && <input className="input" readOnly value={link} onFocus={e => e.target.select()} aria-label="Link da agenda" style={{ marginBottom: 6 }} />}
    <div className="row" style={{ gap: 6 }}><Btn variant="sm" disabled={ocupado || !syncConnected()} onClick={() => void gerar()}>{ocupado ? 'Gerando…' : ligado ? 'Atualizar e copiar link' : 'Criar link'}</Btn>
      {ligado && <Btn variant="sm ghost" onClick={() => void import('../lib/icsAssinar').then(m => { m.pararIcs(); setLigado(false); setLink(null); toast('Link da agenda desligado') })}>Desligar</Btn>}
      {!syncConnected() && <small className="muted">precisa da sincronização com o GitHub ligada</small>}</div>
  </div></div>
}
