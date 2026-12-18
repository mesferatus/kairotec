/*
 * "O que há de novo": a cada atualização com mudanças visíveis, acrescente um bloco NO TOPO.
 * O app mostra uma vez os blocos que você ainda não viu (settings.novidadesVistas guarda o último id).
 * Os ids são datas (AAAA-MM-DD + letra), em ordem.
 */
export interface Novidade { id: string; data: string; itens: string[] }

export const NOVIDADES: Novidade[] = [
  { id: '2026-12-18a', data: '18/12/2026', itens: [
    '✨ Selecione um texto em qualquer tela: a Kai resume, melhora ou vira tarefa.',
    '📝 Cole uma ata na conversa ("ata: …") e a Kai cria as tarefas com prazo.',
    '📸 No PC, Ctrl+Alt+S tira um print da tela e salva como nota.',
    '📱 No celular, compartilhe uma foto ou PDF com o Kairotec e a Kai lê para você.',
    '🎉 Feriados no calendário, ⭐ estrela e 👤 responsável nas tarefas, limite de "em andamento" no quadro.',
    '🗂️ Arquive projetos antigos; modelos novos de projeto (auditoria, implantação, kaizen) e de página (1:1, relatório, checklist).',
    '🌐 Compartilhe uma página do caderno por link (só leitura) e exporte para Word.',
    '⇆ Compare versões de uma página lado a lado.',
    '📊 Insights com 7 dias, meta do mês e mapa de calor de dia × hora.',
    '🙈 Ctrl+Shift+H: modo apresentação, borra seus dados para compartilhar a tela.',
    '⏱️ Widgets novos: foco e próximas reuniões. 💧 A Kai lembra de água e alongar (opcional).',
    '☁️ Sincronização quase ao vivo e aviso quando fica sem internet.',
  ] },
  { id: '2026-12-16b', data: '16/12/2026', itens: [
    '🔄 Sincronização mais esperta: se você mexer na mesma tarefa no PC e no celular, fica a edição mais recente.',
    '🔎 Ctrl+K com filtros: @projeto, #etiqueta, prazo:semana, prazo:atrasada, status:aberta, prio:alta.',
    '📎 Anexos nas tarefas: arquivo, print (Ctrl+V) ou arrastar.',
    '⭐ Seus próprios modelos de página e de projeto ("Salvar como modelo").',
    '🔗 Compartilhe o andamento de um projeto por link, só leitura.',
    '⚡ No Android, as rotinas agendadas avisam mesmo com o app fechado.',
    '🔒 No app de PC, tokens e chaves ficam no cofre do Windows.',
    '🩺 Ajustes → Diagnóstico mostra os erros para você me mandar.',
  ] },
  { id: '2026-12-16a', data: '16/12/2026', itens: [
    '🖥️ A Kai pode usar um servidor local (Ollama com Gemma) em vez da nuvem.',
  ] },
]

/** Blocos ainda não vistos (do mais novo para o mais antigo). */
export function naoVistas(vista?: string): Novidade[] {
  return vista ? NOVIDADES.filter(n => n.id > vista) : NOVIDADES.slice(0, 1)
}
