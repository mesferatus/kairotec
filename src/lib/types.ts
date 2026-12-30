export type Status = 'backlog' | 'todo' | 'doing' | 'review' | 'done'
export type Priority = 'baixa' | 'media' | 'alta'
export type Repeat = 'diaria' | 'semanal' | 'quinzenal' | 'mensal' | 'mensal_semana' | 'cada_n_semanas' | 'dia_util_mes' | 'anual'

export interface Milestone { id: string; title: string; date?: string; done?: boolean }
export interface FileLink { id: string; name: string; url: string; kind: 'pasta' | 'arquivo' | 'link' }
export interface Project { id: string; name: string; color: string; desc?: string; /** fases do projeto (planejamento, execução, entrega…) */ fases?: { id: string; nome: string }[]; milestones?: Milestone[]; links?: FileLink[]; editadoEm?: string; /** compartilhado só leitura (id do Gist) */ shareId?: string; /** arquivado: some do menu e das listas */ arquivado?: boolean; /** emoji do projeto */ icone?: string; /** área da vida: Trabalho, Pessoal, Saúde, Estudos */ areaVida?: string; /** dado de exemplo da primeira abertura */ exemplo?: boolean }
export interface Task {
  /** dado de exemplo da primeira abertura */
  exemplo?: boolean
  /** plano de ação 5W2H */
  w5h2?: { oque?: string; porque?: string; onde?: string; quando?: string; quem?: string; como?: string; quanto?: string }
  id: string; title: string; projectId?: string; status: Status; priority: Priority
  start?: string; due?: string; /** hora do prazo (HH:MM), opcional */ prazoHora?: string; doneAt?: string; estimate?: number; tags: string[]; notes?: string
  createdAt: string
  repeat?: Repeat
  /** 'cada_n_semanas': de quantas em quantas semanas */
  repeatN?: number
  checklist?: { id: string; text: string; done: boolean }[]
  /** fase do projeto em que a tarefa está */
  fase?: string
  /** esperando alguém: quem, desde quando e quando cobrar (vira lembrete) */
  esperando?: { quem: string; desde: string; cobrar?: string }
  /** quem faz (quando divide com a equipe) */
  resp?: string
  /** 📌 fixada no topo das listas */
  estrela?: boolean
  /** ⭐ uma das "minhas 3 do dia" (data AAAA-MM-DD em que foi marcada) */
  estrelaDia?: string
  /** área ou setor (para dividir com a equipe) */
  area?: string
  /** campos personalizados (id do campo em settings.camposTarefa → valor) */
  campos?: Record<string, string>
  timeLog?: { start: string; end: string }[]
  /** lista compartilhada ao vivo (id do Gist) */
  shareId?: string
  /** só começa quando estas terminarem */
  dependeDe?: string[]
  /** quantas vezes o prazo foi empurrado para frente */
  adiamentos?: number
  /** arquivos e prints guardados neste aparelho (só a ficha vai junto com a tarefa) */
  anexos?: Anexo[]
  /** hora da última alteração (para a sincronização ficar com a mais recente) */
  editadoEm?: string
  /** subtarefa: id da tarefa-mãe */
  paiId?: string
  /** repetição conta a partir do dia em que foi feita (não do prazo) */
  repeteAposFeita?: boolean
  /** comentários na tarefa */
  comentarios?: { id: string; at: string; quem?: string; texto: string }[]
  /** o que mudou (status, prazo, prioridade…) */
  historico?: { at: string; quem?: string; o: string }[]
}
export interface Okr { id: string; trimestre: string; objetivo: string; /** meta de longo prazo a que este objetivo serve */ metaLonga?: string; krs: { id: string; texto: string; meta: number; atual: number; projectId?: string }[] }
export interface Anexo { id: string; nome: string; tipo: string; tam: number; at: string; /** texto lido do PDF, para a busca achar */ texto?: string }
export interface CalEvent {
  /** dado de exemplo da primeira abertura */
  exemplo?: boolean
  id: string; title: string; date: string; start: string; end: string
  projectId?: string; location?: string; color?: string
  /** minutos de deslocamento até o local (a Kai avisa a hora de sair) */
  deslocamento?: number
  /** reunião, foco, pessoal, viagem: dá a cor quando não tem projeto */
  tipo?: import('./eventoTipo').TipoEvento
  repeat?: Repeat; until?: string; /** 'cada_n_semanas' */ repeatN?: number; /** dias em que a repetição não acontece (AAAA-MM-DD) */ excecoes?: string[]
  source?: 'outlook' | 'ics' | 'google'; extId?: string
  /** link da reunião online (Teams/Zoom/Meet) */
  link?: string
  /** aparece com contagem regressiva no Início */
  contagem?: boolean
  /** evento de vários dias: último dia (AAAA-MM-DD) */
  ateDia?: string
  editadoEm?: string
}
export interface Note {
  /** dado de exemplo da primeira abertura */
  exemplo?: boolean
  id: string; title: string; body: string; folder: string; tags: string[]; updatedAt: string; pinned?: boolean
  parentId?: string; icon?: string; cover?: string; expanded?: boolean
  /** pasta do caderno (id em settings.pastasNotas); só vale para páginas da raiz */
  pasta?: string
  /** página de índice automático desta pasta (id da pasta) */
  indicePasta?: string
  /** página mensal do Diário da Kai ('2026-12'), de versões antigas: hoje o diário tem tela própria */
  diarioKai?: string
  /** o texto desta página já foi para o Diário; se você tirar a página da lixeira, ela fica no caderno */
  noDiario?: boolean
  trashed?: boolean; wide?: boolean
  /** compartilhada só leitura por link (id do Gist) */
  shareId?: string
  /** privada: não aparece na busca, nas notas recentes, nos widgets nem para a Kai */
  privada?: boolean
  /** conteúdo cifrado por senha (body/doc ficam vazios) */
  cofre?: { sal: string; iv: string; dados: string }
  /** página travada: só leitura (evita editar sem querer) */
  locked?: boolean
  /** estilo da página (como no Notion): fonte e texto pequeno */
  fonte?: 'padrao' | 'serifa' | 'mono'; pequeno?: boolean
  /** posição na lista lateral (arrastar para reordenar) */
  ordem?: number
  comments?: { id: string; text: string; at: string; done?: boolean; quote?: string; quem?: string; /** respostas (conversa) */ respostas?: { id: string; text: string; at: string; quem?: string }[] }[]
  db?: DbSchema
  /** documento do editor (blocos); o body em Markdown é gerado a partir dele */
  doc?: unknown[]
  /** versões anteriores do texto (mais recente primeiro) */
  versions?: { at: string; title: string; body: string }[]
  props?: Record<string, string | number | boolean | undefined>
}
export type PropType = 'text' | 'number' | 'select' | 'date' | 'checkbox' | 'multi' | 'url' | 'progress' | 'created' | 'updated' | 'formula' | 'relation'
export interface Prop { id: string; name: string; type: PropType; options?: { name: string; color: string }[]; formula?: string; relDb?: string }
export type DbView = 'table' | 'board' | 'gallery' | 'list' | 'calendar' | 'timeline'
export type FilterOp = 'tem' | 'nao_tem' | 'igual' | 'diferente' | 'vazio' | 'preenchido' | 'maior' | 'menor'
export interface DbFilter { prop: string; op: FilterOp; value?: string }
export type Calc = 'contar' | 'soma' | 'media' | 'min' | 'max' | 'preenchidos' | 'vazios' | 'marcados'
export interface DbSchema { props: Prop[]; view: DbView; sort?: { prop: string; dir: 1 | -1 }; filters?: DbFilter[]; groupBy?: string; calc?: Record<string, Calc>; hidden?: string[] }
/** quando uma rotina roda sozinha: dia -1 = todo dia, 0..6 = domingo..sábado; ultimo = último horário já rodado */
/** "Meu tema": 3 cores em #rrggbb */
export interface TemaProprio { fundo: string; texto: string; destaque: string }
/** modelo de tarefa: título, checklist e o resto já preenchidos */
export interface ModeloTarefa { id: string; nome: string; titulo: string; checklist: string[]; priority?: Priority; tags?: string[]; estimate?: number }
/** modelo de projeto: tarefas com o dia relativo ao início */
export interface ModeloProjeto { id: string; name: string; icon: string; color: string; tasks: { title: string; dia: number; horas?: number; prioridade?: Priority }[]; meu?: boolean }
/** modelo de página feito por você (a partir de uma nota) */
/** Um dia do Diário. O parágrafo da Kai e o humor não ficam aqui: são calculados (lib/diarioKai.ts) ou estão em `diario`. */
export interface DiaDiario {
  /** o dia (AAAA-MM-DD) */
  id: string
  /** o que você escreveu */
  texto?: string
  /** plano para o dia seguinte (rotina da noite) */
  plano?: string[]
  /** resumo da rotina "Fechamento do dia" */
  fechamento?: string
  /** texto das páginas antigas do caderno; '' = já juntado ao `texto` ou apagado por você */
  antigo?: string
  /** parágrafo antigo da Kai, quando as tarefas daquele dia não existem mais */
  kai?: string
  editadoEm?: string
}
interface ModeloNota { id: string; name: string; icon: string; cover?: string; body: string; doc?: unknown[] }
export interface RotinaAgenda { on: boolean; dia: number; hora: string; ultimo?: string }
export interface Settings { /** a roupa que ficava presa ao trocar de tema já foi revista (lib/temasRoupa.ts) */ kaiRoupaRevista?: boolean; /** acessórios de nível da Kai desligados (ids de lib/niveis.ts) */ kaiItensOff?: string[]; /** acessórios postos antes de chegar no nível deles */ kaiItensOn?: string[]; /** temas em que você já viu o truque secreto da Kai (lib/segredos.ts) */ kaiSegredos?: string[]; /** seções abertas na tela da Kai (começam recolhidas) */ kaiSecoes?: string[]; /** fonte OpenDyslexic no app todo */ fonteDislexia?: boolean; /** tamanho de cada cartão do Início */ tamanhoCartao?: Record<string, 'p' | 'm' | 'g'>; /** personalidade da Kai */ kaiPersona?: 'animada' | 'calma' | 'direta'; /** "Ei, Kai" com o app aberto */ eiKai?: boolean; /** deixa o cérebro local carregado quando o PC está parado */ manterCerebro?: boolean; /** "foco num projeto": o app mostra só ele até a hora */ focoProjeto?: { id: string; ate: string }; /** as 3 da semana escolhidas na revisão guiada */ tresDaSemana?: { semana: string; ids: string[] }; /** ciclos do pomodoro em minutos */ pomodoro?: { foco: number; pausa: number; longa: number; cada: number }; /** aviso para outro serviço quando concluir tarefa */ webhookConcluir?: string; /** metas de longo prazo (1 a 3 anos) */ metasLongas?: { id: string; titulo: string; ano: number }[]; /** ícones coloridos (emoji) no menu */ iconesAlegres?: boolean; /** cartões escondidos no Insights */ insightsOcultos?: string[]; /** false desliga o clima da Kai */ clima?: boolean; /** esconde tarefas do trabalho fora do horário */ fimExpediente?: { hora: string; projetos: string[]; fds?: boolean }; /** false desliga o Diário da Kai */ diarioKai?: boolean; /** voz do aparelho escolhida */ vozAparelho?: string; /** cantos retos em vez de arredondados */ cantos?: 'retos'; theme: string; userName: string; weekStart: 0 | 1; autoExcel: boolean; autoCloud: boolean; onboarded?: boolean; reminders?: boolean; outlookAuto?: boolean; icsUrl?: string; lastOutlookSync?: string; kai?: { frase: string; intent: string }[]; kaiXp?: number; sounds?: boolean; kaiDismissed?: string[]; kaiOutfit?: string; diasDeUso?: string[]; ultimoRelatorioMes?: string; ultimaRevisao?: string; tourKai?: boolean; kaiAuto?: { frase: string; intent: string }[]; kaiStats?: { ok: number; erro: number }; limites?: Record<string, number>; kaiVoz?: 'off' | 'navegador' | 'elevenlabs'; kaiVozId?: string; kaiHist?: { d: string; a: number }[]; msOutlook?: boolean; msExcel?: boolean; listas?: string[]; googleIcs?: string; temaAuto?: { dia: string; noite: string; de?: number; ate?: number; /** segue o claro/escuro do aparelho */ sistema?: boolean; /** escurece no pôr do sol e clareia no nascer (pelo primeiro lugar salvo, senão São Paulo) */ sol?: boolean }; briefDia?: string; briefVoz?: boolean; pausaMin?: number; pinHash?: string; ultimoBackup?: string; kaiEstilo?: 'curto' | 'normal' | 'detalhado'; noiteDia?: string; conquistas?: string[]; sincSenha?: boolean; kaiFatos?: string[]; kaiMemorias?: string[]; kaiMemoriaAte?: string; kaiJeito?: 'auto' | 'trabalho' | 'divertida'; /** meta do mês de entregas no prazo (%) */ metaPrazo?: number; kaiLembraPausa?: boolean; densidade?: 'compacta'; zoomPc?: number; bloqueioMin?: number; feriadosDE?: boolean; camposTarefa?: import('./tarefasExtra').CampoTarefa[]; filtrosSalvos?: import('./tarefasExtra').FiltroSalvo[]; /** MM-DD */ aniversario?: string; aniversarioFesta?: string; metaFesta?: string; inicioFechados?: string[]; coresEtiquetas?: Record<string, string>; colunasLista?: string[]; fusoExtra?: string; jogoRecorde?: number; metaFocoSemana?: number; fontePorTela?: Record<string, number>; daltonico?: boolean; naoPerturbeReuniao?: boolean; ordemInicio?: string[]; inicioOcultos?: string[]; buscasRecentes?: string[]; umaMao?: boolean; /** modelos de tarefa (com checklist pronta) */ modelosTarefa?: ModeloTarefa[]; /** PC: ▶/⏸ e ⏹ do teclado controlam o cronômetro de foco */ teclasMidia?: boolean; exemplosVistos?: boolean; lugares?: { id: string; nome: string; lat: number; lon: number; raio: number }[]; vibrar?: boolean; fundoTema?: boolean; raias?: boolean; /** tarefas concluídas não aparecem em Entregas nem no Calendário */ ocultarFeitas?: boolean; okrs?: Okr[]; larguraMenu?: number; /** PC fraco: quase sem animação */ menosAnimacao?: boolean; /** PC: abrir tarefa em janela no meio (em vez do painel lateral) */ tarefaJanela?: boolean; atalhos?: Partial<Record<import('./atalhos').AcaoAtalho, string>>; lojaUso?: Partial<Record<'festa' | 'pet' | 'aura' | 'som' | 'fundo', string>>
  impressora?: EstiloImpressora; limiteAndamento?: number; kaiAvisaPrazos?: boolean; kaiAvisoDia?: string; kaiFrases?: string[]; kaiImitar?: boolean; ultimoSemanal?: string; rotinas?: Record<string, RotinaAgenda>; temaProprio?: TemaProprio; /** temas marcados com o coração */ temasFav?: string[]; /** tema surpresa todo dia: guarda o último dia em que trocou (AAAA-MM-DD) */ temaSurpresa?: string; modelosProjeto?: ModeloProjeto[]; modelosNota?: ModeloNota[]; novidadesVistas?: string; widgets?: WidgetCfg[]; pastasNotas?: PastaNota[] }

export interface ListaSimples { id: string; nome: string; icone: string; itens: { id: string; texto: string; feito?: boolean; progresso?: number; nota?: string }[]; editadoEm?: string }
export interface Data {
  version: 1
  projects: Project[]; tasks: Task[]; events: CalEvent[]; notes: Note[]
  /** listas simples (filmes, livros, cursos…), separadas das tarefas */
  listas?: ListaSimples[]
  /** cartões de estudo: progresso da repetição espaçada por cartão (id = hash da pergunta) */
  cartoes?: Record<string, { caixa: number; proxima: string }>
  settings: Settings
  updatedAt: string
  timer?: { taskId: string; start: string; mode: 'livre' | 'pomodoro' }
  /** lembretes pedidos à Kai ('me lembra de… às 15h') */
  lembretes?: { id: string; texto: string; at: string; done?: boolean; lugar?: string }[]
  /** diário: humor do dia (1 a 5) e uma frase */
  diario?: { date: string; mood: 1 | 2 | 3 | 4 | 5; text?: string }[]
  /** Diário (views/Diario.tsx): o que foi escrito em cada dia */
  diarioDias?: DiaDiario[]
  /** hábitos com sequência (datas em que foi feito) */
  habitos?: { id: string; name: string; icon: string; days: string[]; archived?: boolean }[]
  /** gastos do dia a dia ('gastei 35 no mercado') */
  gastos?: Gasto[]
  /** metas grandes, ligadas a um projeto ou contadas à mão */
  metas?: Meta[]
  /** itens apagados (para a sincronização não "ressuscitar" o que você apagou) */
  apagados?: { id: string; at: string }[]
  /** quando cada ajuste foi mudado por último (a sincronização fica com o mais novo de cada um) */
  ajustesEm?: Record<string, string>
  /** indicadores próprios (OTIF, lead time…) com histórico */
  kpis?: Kpi[]
  /** lixeira de tarefas e eventos (30 dias) */
  lixeira?: { kind: 'task' | 'event'; item: Task | CalEvent; at: string }[]
}
export interface Kpi { id: string; nome: string; unidade?: string; meta?: number; maiorMelhor?: boolean; pontos: { date: string; v: number }[]; editadoEm?: string }
interface Gasto { id: string; valor: number; desc: string; cat: string; date: string; editadoEm?: string }
export interface Meta { id: string; title: string; icon: string; due?: string; projectId?: string; alvo?: number; feito?: number; createdAt: string; done?: boolean; editadoEm?: string }

export const STATUS_LABEL: Record<Status, string> = { backlog: 'Backlog', todo: 'A fazer', doing: 'Em andamento', review: 'Revisão', done: 'Concluído' }
export const PRIORITY_LABEL: Record<Priority, string> = { baixa: 'Baixa', media: 'Média', alta: 'Alta' }

export const REPEAT_LABEL: Record<Repeat, string> = { diaria: 'Todo dia', semanal: 'Toda semana', quinzenal: 'A cada 15 dias', mensal: 'Todo mês', mensal_semana: 'Mesmo dia da semana no mês', cada_n_semanas: 'A cada N semanas', dia_util_mes: 'Mesmo dia útil do mês', anual: 'Todo ano' }

/** widget da área de trabalho do PC (tela Widgets) */
export type WidgetTipo = 'relogio' | 'fotos' | 'agenda' | 'frase' | 'contagem' | 'notas' | 'mes' | 'tarefas' | 'progresso' | 'foco' | 'reunioes' | 'recibo'
/** visual da impressorinha; vazio = acompanha o tema do app */
export type PapelRecibo = 'serrilhado' | 'ondas' | 'nuvem' | 'ticket' | 'pergaminho' | 'caderno' | 'quadriculado'
export type FormaImpressora = 'classica' | 'redonda' | 'retro' | 'gatinho' | 'nuvem'
export interface EstiloImpressora { tema?: string; papel?: PapelRecibo; forma?: FormaImpressora }
export interface WidgetCfg {
  id: string; tipo: WidgetTipo; ativo: boolean
  fonte?: string; cor?: string; fundo?: 'nenhum' | 'vidro' | 'solido'; corFundo?: string; tamanho?: number
  seg?: boolean; h12?: boolean; data?: boolean
  titulo?: string; alvo?: string; texto?: string; intervalo?: number
  /** posição travada na área de trabalho (não arrasta nem muda de tamanho) */
  travado?: boolean
}

/** Pasta do caderno: agrupa páginas da raiz (como as seções do AppFlowy/Notion). */
export interface PastaNota { id: string; nome: string; icone?: string }
