/** Atalhos de teclado que você escolhe (Ajustes → Ajuda e app → Atalhos). */
export type AcaoAtalho = 'busca' | 'menu' | 'apresentacao' | 'novaTarefa' | 'novoEvento' | 'novaPagina' | 'kai' | 'ajuda'
export const ACOES_ATALHO: { id: AcaoAtalho; nome: string; padrao: string }[] = [
  { id: 'busca', nome: 'Buscar e comandos', padrao: 'ctrl+k' },
  { id: 'novaTarefa', nome: 'Nova tarefa', padrao: 'n' },
  { id: 'novoEvento', nome: 'Novo evento', padrao: 'e' },
  { id: 'novaPagina', nome: 'Nova página no caderno', padrao: 'p' },
  { id: 'kai', nome: 'Falar com a Kai', padrao: 'k' },
  { id: 'menu', nome: 'Recolher o menu', padrao: 'ctrl+b' },
  { id: 'apresentacao', nome: 'Modo apresentação (borra os dados)', padrao: 'ctrl+shift+h' },
  { id: 'ajuda', nome: 'Ver todos os atalhos', padrao: '?' },
]

/** Transforma o evento de teclado em texto: "ctrl+shift+h", "n", "?". */
export function combo(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>): string {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase()
  if (['control', 'shift', 'alt', 'meta'].includes(k)) return ''
  const mods = [(e.ctrlKey || e.metaKey) && 'ctrl', e.altKey && 'alt', e.shiftKey && k.length > 1 && 'shift', e.shiftKey && /^[a-z0-9]$/.test(k) && 'shift'].filter(Boolean)
  return [...new Set(mods), k].join('+')
}
export const atalhoDe = (meus: Partial<Record<AcaoAtalho, string>> | undefined, a: AcaoAtalho) => meus?.[a] ?? ACOES_ATALHO.find(x => x.id === a)!.padrao
/** Atalhos sem Ctrl/Alt só valem fora de campos de texto. */
export const precisaForaDoTexto = (c: string) => !/^(ctrl|alt)\+/.test(c)
export const mostrar = (c: string) => c.split('+').map(p => p === 'ctrl' ? 'Ctrl' : p === 'alt' ? 'Alt' : p === 'shift' ? 'Shift' : p.length === 1 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1)).join('+')
/** Ação que já usa este atalho (para avisar conflito). */
export const quemUsa = (meus: Partial<Record<AcaoAtalho, string>> | undefined, c: string, menos?: AcaoAtalho) => ACOES_ATALHO.find(a => a.id !== menos && atalhoDe(meus, a.id) === c)
