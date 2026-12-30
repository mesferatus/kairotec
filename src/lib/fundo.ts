/*
 * Tarefas que o app roda sozinho em segundo plano enquanto está aberto: tema pelo horário, revisão da
 * semana, conta Microsoft (agenda e Excel no OneDrive), links compartilhados, lembrete do relatório
 * de sexta e backup diário. Saíram do App.tsx para ele ficar menor.
 */
import { useEffect, useRef, type MutableRefObject } from 'react'
import type { Data } from './types'
import { useAcoes } from './store'
import { makeBackup } from './backup'
import { weeklyReview } from './life'
import { updateShared } from './sharelist'
import { assinatura, atualizarProjeto } from './shareprojeto'
import { assinaturaNota, atualizarNota } from './sharenota'
import { msConnected, msPullExcel, msSyncCalendar, msUploadExcel } from './msgraph'
import { logErro } from './diag'
import { play } from './sound'
import { solDoDia, LUGAR_PADRAO } from './sol'
import { temaDoDia } from './surpresa'
import { iso } from './date'

export function useTarefasDeFundo(data: Data, live: MutableRefObject<Data>) {
  const { replaceAll, setSettings, toast } = useAcoes()
  // tema automático pelo horário
  useEffect(() => {
    const tick = () => { const a = live.current.settings.temaAuto; if (!a) return
      const agora = new Date(), lg = live.current.settings.lugares?.[0] ?? LUGAR_PADRAO
      const sol = a.sol ? solDoDia(agora, lg.lat, lg.lon) : undefined
      const h = agora.getHours() + agora.getMinutes() / 60, de = sol?.nasce ?? a.de ?? 7, ate = sol?.poe ?? a.ate ?? 19
      const escuro = a.sistema ? matchMedia('(prefers-color-scheme: dark)').matches : !(de <= ate ? h >= de && h < ate : h >= de || h < ate)
      const want = escuro ? a.noite : a.dia
      if (live.current.settings.theme !== want) setSettings({ theme: want, kaiOutfit: live.current.settings.kaiOutfit }) } // troca sozinha: mantém a roupa
    tick(); const i = setInterval(tick, 60000)
    const mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener?.('change', tick)
    return () => { clearInterval(i); mq.removeEventListener?.('change', tick) }
  }, [data.settings.temaAuto]) // eslint-disable-line react-hooks/exhaustive-deps
  // tema surpresa: troca uma vez por dia (se você escolher outro, ele fica até amanhã)
  useEffect(() => {
    const troca = () => { const s = live.current.settings, hoje = iso(new Date()); if (s.temaSurpresa && s.temaSurpresa < hoje) setSettings({ theme: temaDoDia(new Date(), s.temasFav), temaSurpresa: hoje }) }
    troca(); const i = setInterval(troca, 60000); return () => clearInterval(i)
  }, [data.settings.temaSurpresa]) // eslint-disable-line react-hooks/exhaustive-deps
  // revisão semanal automática: a partir de sexta, uma vez por semana
  useEffect(() => {
    const rev = () => {
      const d = live.current, now = new Date(); if (!d.settings.onboarded || now.getDay() < 5 && now.getDay() !== 0 || now.getDay() === 5 && now.getHours() < 14) return
      const r = weeklyReview(d, now); if (d.settings.ultimaRevisao === r.title) return
      replaceAll({ ...d, notes: [...d.notes, { id: 'rv' + Date.now(), title: r.title, icon: '🔁', folder: 'Revisões', body: r.body, tags: ['revisao'], updatedAt: now.toISOString() }], settings: { ...d.settings, ultimaRevisao: r.title } })
      play('chime'); toast(`🔁 Sua revisão da semana está em Notas → Revisões. Quer fazer a revisão guiada agora?`, { label: 'Fazer agora', run: () => window.dispatchEvent(new Event('kairotec:revisao-guiada')) })
    }
    const t = setTimeout(rev, 9000), i = setInterval(rev, 30 * 60000) // sexta à tarde: aparece mesmo com o app aberto desde cedo
    return () => { clearTimeout(t); clearInterval(i) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // conta Microsoft: agenda a cada 15 min; Excel no OneDrive sobe 1 min depois de cada mudança e as edições de lá voltam a cada 5 min
  useEffect(() => {
    let stop = false
    const cal = async () => { const d = live.current; if (stop || !d.settings.msOutlook || !msConnected()) return; try { const r = await msSyncCalendar(d); replaceAll({ ...live.current, events: r.data.events, settings: { ...live.current.settings, lastOutlookSync: r.data.settings.lastOutlookSync } }) } catch { /* tenta de novo depois */ } }
    const pullX = async () => {
      const d = live.current; if (stop || !d.settings.msExcel || !msConnected()) return
      try { const b = await msPullExcel(); if (!b) return; const { applyExcelEdits } = await import('./excel'); const r = await applyExcelEdits(live.current, b); if (r.changed) { replaceAll(r.data); toast(`📊 ${r.changed} ${r.changed === 1 ? 'mudança' : 'mudanças'} do Excel aplicadas`) } } catch { /* ignore */ }
    }
    const t = setTimeout(() => { cal(); pullX() }, 5000), i1 = setInterval(cal, 15 * 60000), i2 = setInterval(pullX, 5 * 60000)
    return () => { stop = true; clearTimeout(t); clearInterval(i1); clearInterval(i2) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // listas compartilhadas ao vivo: quando o checklist muda, atualiza o link (5 s depois)
  const shareSig = data.tasks.filter(t => t.shareId).map(t => t.shareId + JSON.stringify(t.checklist) + t.title).join('|')
  useEffect(() => {
    if (!shareSig) return
    const t = setTimeout(() => { live.current.tasks.filter(x => x.shareId).forEach(x => updateShared(x.shareId!, x, live.current.settings.userName?.split(' ')[0]).catch(() => {})) }, 5000)
    return () => clearTimeout(t)
  }, [shareSig, live])
  // projetos compartilhados (só leitura): quando entregas ou marcos mudam, atualiza o link (10 s depois)
  const projSig = data.projects.filter(p => p.shareId).map(p => p.shareId + assinatura(data, p)).join('|')
  useEffect(() => {
    if (!projSig) return
    const t = setTimeout(() => { const d = live.current; d.projects.filter(p => p.shareId).forEach(p => atualizarProjeto(p.shareId!, d, p, d.settings.userName?.split(' ')[0]).catch(e => logErro('projeto compartilhado', e))) }, 10000)
    return () => clearTimeout(t)
  }, [projSig, live])
  // páginas compartilhadas: quando o texto muda, atualiza o link (15 s depois)
  const notaSig = data.notes.filter(n => n.shareId && !n.trashed).map(n => n.shareId + assinaturaNota(n)).join('|')
  useEffect(() => {
    if (!notaSig) return
    const t = setTimeout(() => { const d = live.current; d.notes.filter(n => n.shareId && !n.trashed).forEach(n => atualizarNota(n.shareId!, n, d.settings.userName?.split(' ')[0]).catch(e => logErro('página compartilhada', e))) }, 15000)
    return () => clearTimeout(t)
  }, [notaSig, live])
  const xlTimer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => {
    if (!data.settings.msExcel || !msConnected()) return
    clearTimeout(xlTimer.current)
    xlTimer.current = setTimeout(async () => { try { const { buildWorkbook } = await import('./excel'); await msUploadExcel(await buildWorkbook(live.current)) } catch { /* ignore */ } }, 60000)
  }, [data.tasks, data.events, data.notes, data.settings.msExcel, live])
  // sexta à tarde: lembra do relatório semanal (uma vez por semana)
  useEffect(() => {
    const tick = () => { const n = new Date(), d = live.current, wk = `${n.getFullYear()}-${Math.floor((n.getTime() - new Date(n.getFullYear(), 0, 1).getTime()) / 6048e5)}`
      if (n.getDay() === 5 && n.getHours() >= 16 && d.settings.ultimoSemanal !== wk) { setSettings({ ultimoSemanal: wk }); toast('📊 Sexta! Seu relatório semanal está pronto no Painel → Semana') } }
    const t = setTimeout(tick, 15000), i = setInterval(tick, 30 * 60000); return () => { clearTimeout(t); clearInterval(i) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // backup automático: 10 s depois de abrir, uma vez por dia
  useEffect(() => { const t = setTimeout(() => { makeBackup(live.current).then(b => { if (b) console.info('Kairotec: backup do dia guardado') }).catch(() => {}) }, 10000); return () => clearTimeout(t) }, [live])  
}
