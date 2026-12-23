import { NotaSolo } from './components/NotaSolo'
import { Rapida } from './components/Rapida'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/sora'
import '@fontsource-variable/figtree'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './index.css'
import App from './App.tsx'
import { ListViewer } from './components/ListViewer'
import { ProjectViewer } from './components/ProjectViewer'
import { NoteViewer } from './components/NoteViewer'
import { ErrorBoundary } from './components/ErrorBoundary'
import { DialogoHost } from './components/Dialogo'
import { WidgetRecibo } from './components/WidgetRecibo'
import { WidgetJanela } from './components/WidgetJanela'
import { capturarErros } from './lib/diag'
import { iniciarSegredos } from './lib/segredo'

// PWA: guarda o convite de instalação (Edge/Chrome) para o botão "Instalar no computador"
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); (window as unknown as { kInstall?: Event }).kInstall = e; window.dispatchEvent(new Event('kairotec:installable')) })
capturarErros()

const qs = new URLSearchParams(location.search), lista = qs.get('lista'), projeto = qs.get('projeto'), pagina = qs.get('pagina'), solo = qs.get('solo'), widget = window.kairotecDesktop ? qs.get('widget') : null, rapida = window.kairotecDesktop && qs.get('rapida')

// Decifra as chaves guardadas antes de abrir (no máximo 1,5 s de espera; se falhar, abre mesmo assim)
const pronto = Promise.race([iniciarSegredos().catch(() => { /* segue sem cifra */ }), new Promise(r => setTimeout(r, 1500))])
pronto.then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>{rapida ? <Rapida /> : widget === '1' ? <WidgetRecibo /> : widget ? <WidgetJanela id={widget} /> : lista ? <ListViewer id={lista} /> : projeto ? <ProjectViewer id={projeto} /> : pagina ? <NoteViewer id={pagina} /> : solo ? <NotaSolo id={solo} /> : <App />}<DialogoHost /></ErrorBoundary>
  </StrictMode>,
)).then(() => requestAnimationFrame(() => setTimeout(async () => {
  // tempo até a 1ª tela: se piorar muito numa versão nova, fica registrado no diagnóstico
  const { registrarAbertura } = await import('./lib/abertura'); const r = registrarAbertura(performance.now())
  if (r.piorou) { const { logErro } = await import('./lib/diag'); logErro('abertura', new Error(`O app está abrindo mais devagar nesta versão: ~${(r.mediana / 1000).toFixed(1)} s (antes ~${((r.anterior ?? 0) / 1000).toFixed(1)} s)`)) }
}, 0)))

// Atualização automática: o app verifica se há versão nova ao abrir, ao voltar para a aba e a cada 30 min.
// Quando a versão nova assume, avisa com um botão para recarregar (os dados ficam no aparelho e não se perdem).
if ('serviceWorker' in navigator && import.meta.env.PROD && !window.kairotecDesktop) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
      const check = () => reg.update().catch(() => { /* offline */ })
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
      setInterval(check, 30 * 60 * 1000)
      let had = !!navigator.serviceWorker.controller
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) window.dispatchEvent(new Event('kairotec:update')); had = true })
    } catch { /* sem modo offline */ }
  })
}
