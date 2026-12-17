import { fromJson } from './store'
import { readLocal, readIdb } from './persist'
import { aplicarTema } from './tema'
import type { Data } from './types'

/** só lê os dados salvos (para as janelinhas de widget, que não gravam nem sincronizam) */
export async function lerDados(): Promise<Data | null> {
  try { const raw = readLocal() ?? await readIdb(); return raw ? fromJson(raw) : null } catch { return null }
}
/** aplica o tema do app na página */
export function temaDe(d: Data) {
  document.documentElement.dataset.theme = d.settings.theme
  aplicarTema(document.documentElement, d.settings.theme, d.settings.temaProprio)
}
