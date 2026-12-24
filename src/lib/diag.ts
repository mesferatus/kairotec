/*
 * Registro de erros (fica só neste aparelho, nos últimos 50). Aparece em Ajustes → Ajuda e app → Diagnóstico,
 * com botão para copiar e mandar: ajuda a achar bugs que só acontecem num PC (ex.: o da empresa).
 */
const K = 'kairotec:erros', MAX = 50
export interface Erro { t: string; m: string; onde?: string }

export function lerErros(): Erro[] { try { const xs = JSON.parse(localStorage.getItem(K) || '[]'); return Array.isArray(xs) ? xs : [] } catch { return [] } }
export function limparErros() { try { localStorage.removeItem(K) } catch { /* sem acesso */ } }

let ultimo = ''
/** Guarda um erro. Repetições seguidas do mesmo erro viram uma linha só. */
export function logErro(onde: string, e: unknown) {
  const m = (e instanceof Error ? (e.stack || e.message) : typeof e === 'string' ? e : (() => { try { return JSON.stringify(e) } catch { return String(e) } })()).slice(0, 800)
  const chave = `${onde}|${m.split('\n')[0]}`
  if (chave === ultimo) return
  ultimo = chave
  try { localStorage.setItem(K, JSON.stringify([...lerErros(), { t: new Date().toISOString(), m, onde }].slice(-MAX))) } catch { /* sem espaço */ }
}

/** Texto para copiar: onde roda, aparelho e os erros. */
export function relatorio(): string {
  const xs = lerErros()
  return [`Kairotec · ${window.kairotecDesktop ? 'app de PC' : location.origin} · ${navigator.userAgent}`, `${xs.length} erro(s)`, ...xs.map(x => `[${x.t}] ${x.onde ?? '?'}: ${x.m}`)].join('\n')
}

/** Liga a captura de erros não tratados (chamar uma vez ao abrir). */
export function capturarErros() {
  window.addEventListener('error', e => logErro('janela', e.error ?? e.message))
  window.addEventListener('unhandledrejection', e => logErro('promessa', e.reason))
}

/** erro de download bloqueado (rede da empresa, sem internet, site bloqueado) → mensagem clara */
export function erroAmigavel(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e ?? '')
  if (/huggingface|Forbidden|403|on 'Cache'|Failed to fetch|NetworkError|Load failed|ERR_|blocked/i.test(m))
    return 'A rede bloqueou o download do modelo de IA (huggingface.co). Na rede da empresa isso é comum: baixe uma vez em outra rede (ele fica salvo no aparelho) ou use "Servidor local (URL)".'
  return m || 'Erro desconhecido'
}
