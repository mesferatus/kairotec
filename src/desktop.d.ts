interface Window {
  /** Presente só no app de desktop (.exe). */
  kairotecDesktop?: {
    notificar?: (titulo: string, texto: string, dados?: Record<string, string>) => void
    onNotif?: (cb: (v: { action: string; data: Record<string, string> }) => void) => void
    isDesktop: true
    onUpdateReady: (cb: (version: string) => void) => void
    /** botão "Atualizar o app": procura versão nova agora */
    procurarUpdate?: () => Promise<{ estado: 'nova' | 'pronta' | 'atual' | 'erro' | 'dev'; versao?: string; atual: string; erro?: string }>
    /** cérebro da Kai rodando no próprio PC (node-llama-cpp) */
    cerebro?: {
      estado: () => Promise<CerebroEstado>
      baixar: () => Promise<CerebroEstado>
      escolherArquivo: () => Promise<CerebroEstado>
      conversar: (msgs: { role: 'system' | 'user' | 'assistant'; content: string }[], opts?: { maxTokens?: number; temperature?: number; aosPoucos?: boolean; /** começo das instruções que não muda (lido uma vez só) */ fixo?: string; /** JSON Schema que a resposta é obrigada a seguir */ esquema?: object }) => Promise<string>
      /** pedaços da resposta enquanto ela é escrita (com aosPoucos) */
      onPedaco?: (cb: (pedaco: string) => void) => () => void
      desligar: () => Promise<void>
      /** carrega o modelo antes da primeira pergunta */
      aquecer?: (instrucoes?: string) => Promise<CerebroEstado>
      onEstado: (cb: (e: CerebroEstado) => void) => () => void
    }
    onUpdateError?: (cb: (msg: string) => void) => void
    restart: () => void
    onQuick: (cb: () => void) => void
    /** janelinha rápida de tarefa (Ctrl+Alt+T) */
    rapidaCriar?: (texto: string) => void
    rapidaFechar?: () => void
    onCriarTexto?: (cb: (texto: string) => void) => void
    sempreNoTopo?: (on: boolean) => Promise<boolean>
    teclasMidia?: (on: boolean) => void
    onMidia?: (cb: (k: 'play' | 'stop') => void) => void
    /** print da tela (Ctrl+Alt+S): imagem JPEG em data URL */
    onPrint?: (cb: (url: string) => void) => void
    onGo?: (cb: (v: string) => void) => void
    onMini?: (cb: (m: boolean) => void) => void
    toggleMini?: () => void
    /** widget do recibo no canto da tela: imprimir de novo (vindo do app) */
    onWidgetPrint?: (cb: () => void) => void
    /** widget: mostrar/esconder/fixar por cima, ligar/desligar "toda manhã", abrir o app */
    widget?: (p: { mostrar?: boolean; esconder?: boolean; recolher?: boolean; manha?: boolean; abrir?: boolean }) => Promise<{ manha: boolean; visivel: boolean; recolhido: boolean }>
    /** widgets da área de trabalho (tela Widgets) */
    widgetsSync?: (lista: import('./lib/types').WidgetCfg[]) => Promise<void>
    widgetCfg?: (id: string) => Promise<import('./lib/types').WidgetCfg | null>
    onWidgetCfg?: (cb: (c: import('./lib/types').WidgetCfg) => void) => void
    ditado?: () => Promise<{ ok: boolean }>
    widgetFechar?: (id: string) => void
    onWidgetOff?: (cb: (id: string) => void) => void
    fotosPasta?: (id: string) => Promise<{ pasta: string; total: number } | null>
    fotosArquivos?: (id: string) => Promise<{ pasta: string; total: number } | null>
    widgetArrastar?: (id: string, modo: 'mover' | 'tamanho', fase: 'inicio' | 'mover' | 'fim') => void
    widgetTamanho?: (id: string, escala: number) => Promise<void>
    widgetMuda?: (id: string, patch: { texto?: string; travado?: boolean }) => void
    onWidgetPatch?: (cb: (id: string, p: { texto?: string; travado?: boolean }) => void) => void
    foto?: (id: string, i: number) => Promise<{ url: string; total: number } | null>
    prefs: (p?: Record<string, unknown>) => Promise<{ startup?: boolean; tray?: boolean; version?: string; widgetManha?: boolean }>
    outlook: () => Promise<{ ok: boolean; items?: import('./lib/outlook').OutlookItem[]; error?: string }>
    backup: (json: string) => Promise<{ ok: boolean; dir?: string; error?: string }>
    backupDir: () => Promise<string>
    backupEscolher?: (limpar?: boolean) => Promise<string | null>
    backupPasta?: () => Promise<string>
    /** tamanho do texto da janela (1 = 100%) */
    zoom?: (fator: number) => void
    open: (target: string) => Promise<{ ok: boolean; error?: string }>
    pathOf: (file: File) => string
    /** cofre do Windows: devolve base64 cifrado, ou null se indisponível */
    cifrar?: (t: string) => string | null
    decifrar?: (b: string) => string | null
    fetch: (req: { url: string; method?: string; headers?: Record<string, string>; body?: string; bodyBase64?: string; wantBase64?: boolean }) => Promise<{ ok: boolean; status: number; text: string; base64?: string }>
  }
}

interface CerebroEstado { pronto: boolean; arquivo: string; bytes: number; baixando: { feito: number; total: number } | null; carregado: boolean; erro: string }
