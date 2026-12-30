/** Widgets da tela inicial do Android: a lista da tela Widgets e o pedido para adicionar (o Android pede confirmação). */
import { Capacitor, registerPlugin } from '@capacitor/core'

export type WidgetCelular = 'recibo' | 'dia' | 'proxima' | 'mes' | 'foco'
export const WIDGETS_CELULAR: { tipo: WidgetCelular; nome: string; icone: string; desc: string }[] = [
  { tipo: 'recibo', nome: 'Recibo do dia', icone: 'receipt-text', desc: 'A impressorinha com a agenda e as entregas de hoje' },
  { tipo: 'dia', nome: 'Kai e o dia', icone: 'calendar', desc: 'Compromissos, tarefas e o microfone para falar uma tarefa' },
  { tipo: 'proxima', nome: 'Próxima entrega', icone: 'circle-check', desc: 'Pequeno: só o que vence primeiro' },
  { tipo: 'mes', nome: 'Calendário do mês', icone: 'calendar-days', desc: 'O mês inteiro, com os dias marcados' },
  { tipo: 'foco', nome: 'Cronômetro de foco', icone: 'timer', desc: 'Começa e para sem abrir o app' },
]

const P = registerPlugin<{ adicionar(o: { tipo: WidgetCelular }): Promise<{ pediu: boolean }>; atualizar(): Promise<void> }>('WidgetsCelular')

export const noAndroid = () => { try { return Capacitor.isNativePlatform() } catch { return false } }
/** O APK instalado já sabe adicionar? (o conteúdo do app atualiza sozinho, o APK não) */
export const apkComWidgets = () => Capacitor.isPluginAvailable('WidgetsCelular')
/** true = o Android mostrou o pedido; false = precisa adicionar segurando o dedo na tela inicial */
export const adicionarNoCelular = (tipo: WidgetCelular) => P.adicionar({ tipo }).then(r => r.pediu).catch(() => false)
/** os dados mudaram: redesenha os widgets agora, sem esperar você sair do app (APK antigo: só ao sair) */
export const redesenharWidgets = () => { if (apkComWidgets()) void P.atualizar().catch(() => { /* APK antigo */ }) }
