interface Window {
  /** Presente só no app de desktop (.exe). */
  kairotecDesktop?: {
    isDesktop: true
    onUpdateReady: (cb: (version: string) => void) => void
    onUpdateError?: (cb: (msg: string) => void) => void
    restart: () => void
    onQuick: (cb: () => void) => void
    onGo?: (cb: (v: string) => void) => void
    onMini?: (cb: (m: boolean) => void) => void
    toggleMini?: () => void
    /** widget do recibo no canto da tela: imprimir de novo (vindo do app) */
    onWidgetPrint?: (cb: () => void) => void
    /** widget: mostrar/esconder/fixar por cima, ligar/desligar "toda manhã", abrir o app */
    widget?: (p: { mostrar?: boolean; esconder?: boolean; fixo?: boolean; manha?: boolean; abrir?: boolean }) => Promise<{ manha: boolean; visivel: boolean }>
    prefs: (p?: Record<string, unknown>) => Promise<{ startup?: boolean; tray?: boolean; version?: string; widgetManha?: boolean }>
    outlook: () => Promise<{ ok: boolean; items?: import('./lib/outlook').OutlookItem[]; error?: string }>
    backup: (json: string) => Promise<{ ok: boolean; dir?: string; error?: string }>
    backupDir: () => Promise<string>
    open: (target: string) => Promise<{ ok: boolean; error?: string }>
    pathOf: (file: File) => string
    /** cofre do Windows: devolve base64 cifrado, ou null se indisponível */
    cifrar?: (t: string) => string | null
    decifrar?: (b: string) => string | null
    fetch: (req: { url: string; method?: string; headers?: Record<string, string>; body?: string; bodyBase64?: string; wantBase64?: boolean }) => Promise<{ ok: boolean; status: number; text: string; base64?: string }>
  }
}
