/*
 * Cérebro da Kai no PC: um modelo de linguagem que roda dentro do próprio app (CPU, sem placa de vídeo),
 * com o node-llama-cpp. Nada sai do computador.
 *
 * O arquivo do modelo (~1,3 GB) não vai dentro do instalador: o app baixa uma vez do Release
 * "cerebro-v1" deste repositório no GitHub (o mesmo caminho das atualizações, que a rede da empresa
 * libera) e guarda em <dados do app>/cerebro. Se nem o GitHub passar, dá para apontar um .gguf
 * que já esteja no PC (pendrive, pasta da rede…).
 */
const { app, net, dialog, BrowserWindow } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const ARQUIVO = 'kai-cerebro.gguf'
const URL_MODELO = 'https://github.com/mesferatus/kairotec/releases/download/cerebro-v1/' + ARQUIVO
const MIN_BYTES = 200 * 1024 * 1024 // abaixo disso o arquivo está incompleto

const pasta = () => path.join(app.getPath('userData'), 'cerebro')
const cfgPath = () => path.join(pasta(), 'cerebro.json')
const lerCfg = () => { try { return JSON.parse(fs.readFileSync(cfgPath(), 'utf8')) } catch { return {} } }
const salvarCfg = c => { fs.mkdirSync(pasta(), { recursive: true }); fs.writeFileSync(cfgPath(), JSON.stringify(c)) }
const caminhoModelo = () => { const c = lerCfg(); return c.arquivo && fs.existsSync(c.arquivo) ? c.arquivo : path.join(pasta(), ARQUIVO) }
const tamanho = f => { try { return fs.statSync(f).size } catch { return 0 } }

let baixando = null // { feito, total }
let erro = ''
let motor = null // { llama, model, context }
let carregando = null
let fila = Promise.resolve()

const avisar = () => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('kairotec:cerebro', estado()) }

function estado() {
  const f = caminhoModelo(), t = tamanho(f)
  return { pronto: t >= MIN_BYTES, arquivo: f, bytes: t, baixando: baixando ? { ...baixando } : null, carregado: !!motor, erro }
}

/** Baixa o modelo do GitHub, continuando de onde parou se a conexão cair. */
async function baixar() {
  if (baixando) return estado()
  const destino = path.join(pasta(), ARQUIVO), parcial = destino + '.part'
  fs.mkdirSync(pasta(), { recursive: true }); erro = ''
  baixando = { feito: tamanho(parcial), total: 0 }; avisar()
  try {
    for (let tentativa = 0; ; tentativa++) {
      try {
        const ja = tamanho(parcial)
        const r = await net.fetch(URL_MODELO, { headers: ja ? { Range: `bytes=${ja}-` } : {} })
        if (r.status === 404) throw new Error('o arquivo do cérebro ainda não foi publicado no GitHub')
        if (!r.ok && r.status !== 206) throw new Error('o GitHub respondeu ' + r.status)
        const continua = r.status === 206
        const total = Number(r.headers.get('content-length') || 0) + (continua ? ja : 0)
        baixando = { feito: continua ? ja : 0, total }
        const out = fs.createWriteStream(parcial, { flags: continua ? 'a' : 'w' })
        let ultimo = 0
        try {
          for await (const pedaco of r.body) {
            if (!out.write(pedaco)) await new Promise(res => out.once('drain', res))
            baixando.feito += pedaco.length
            if (Date.now() - ultimo > 500) { ultimo = Date.now(); avisar() }
          }
        } finally { await new Promise(res => out.end(res)) }
        break
      } catch (e) {
        if (tentativa >= 4 || /ainda não foi publicado/.test(String(e?.message))) throw e
        await new Promise(res => setTimeout(res, 3000 * (tentativa + 1)))
      }
    }
    if (tamanho(parcial) < MIN_BYTES) throw new Error('o download veio incompleto')
    fs.renameSync(parcial, destino)
    const c = lerCfg(); delete c.arquivo; salvarCfg(c)
  } catch (e) { erro = String(e?.message || e) } finally { baixando = null; avisar() }
  return estado()
}

/** Usa um .gguf que já está no PC (quando nem o GitHub passa na rede). */
async function escolherArquivo() {
  const r = await dialog.showOpenDialog({ title: 'Arquivo do cérebro da Kai (.gguf)', properties: ['openFile'], filters: [{ name: 'Modelo GGUF', extensions: ['gguf'] }] })
  if (r.canceled || !r.filePaths[0]) return estado()
  if (tamanho(r.filePaths[0]) < MIN_BYTES) { erro = 'esse arquivo é pequeno demais para ser o cérebro'; return estado() }
  await descarregar(); salvarCfg({ ...lerCfg(), arquivo: r.filePaths[0] }); erro = ''; avisar()
  return estado()
}

async function descarregar() {
  const m = motor; motor = null
  if (m) { try { await m.context.dispose(); await m.model.dispose() } catch { /* ignore */ } }
}

async function abrirMotor() {
  const { getLlama } = await import('node-llama-cpp')
  return getLlama({ gpu: false, build: 'never' })
}

async function carregar() {
  if (motor) return motor
  if (carregando) return carregando
  carregando = (async () => {
    const f = caminhoModelo()
    if (tamanho(f) < MIN_BYTES) throw new Error('o cérebro ainda não foi baixado')
    const llama = await abrirMotor()
    const model = await llama.loadModel({ modelPath: f })
    // 8 mil tokens cabem as instruções, os dados do dia e a conversa; PC com pouca memória fica com 4 mil
    const context = await model.createContext({ contextSize: 8192 }).catch(() => model.createContext({ contextSize: 4096 }))
    // uma sequência só, reaproveitada: criar outra a cada pergunta dava "No sequences left" em perguntas seguidas
    // e jogava fora a leitura das instruções, que são sempre as mesmas
    const { resolveChatWrapper } = await import('node-llama-cpp')
    motor = { llama, model, context, seq: context.getSequence(), wrapper: resolveChatWrapper(model), fixo: '' }; avisar()
    return motor
  })()
  try { return await carregando } finally { carregando = null }
}

/**
 * As instruções da Kai são iguais em toda pergunta. Aqui o modelo lê essa parte uma vez e guarda o ponto (checkpoint);
 * nas próximas, só lê os dados novos. É o que faz a resposta começar bem antes num PC sem placa de vídeo.
 */
async function lerInstrucoes(m, fixo) {
  if (!fixo || m.fixo === fixo) return
  const fichas = fim => m.wrapper.generateContextState({ chatHistory: [{ type: 'system', text: fixo + '\n\n' + fim }, { type: 'user', text: '-' }, { type: 'model', response: [''] }] }).contextText.tokenize(m.model.tokenizer)
  const a = fichas('DADOS: a'), b = fichas('Outro b')
  let n = 0; while (n < a.length && a[n] === b[n]) n++
  if (n < 50) return
  await m.seq.clearHistory()
  await m.seq.evaluateWithoutGeneratingNewTokens(a.slice(0, n))
  await m.seq.takeCheckpoint()
  m.fixo = fixo
}

/** Conversa: msgs = [{ role: 'system' | 'user' | 'assistant', content }]. Uma pergunta por vez. */
function conversar(msgs, opts = {}, aoPedaco) {
  const vez = fila.then(async () => {
    const { LlamaChatSession } = await import('node-llama-cpp')
    const m = await carregar()
    const sistema = msgs.filter(x => x.role === 'system').map(x => x.content).join('\n\n')
    const resto = msgs.filter(x => x.role !== 'system')
    const ultima = resto.pop()
    if (!ultima || ultima.role !== 'user') throw new Error('falta a pergunta')
    if (opts.fixo && sistema.startsWith(opts.fixo)) await lerInstrucoes(m, opts.fixo).catch(() => { m.fixo = '' })
    const sessao = new LlamaChatSession({ contextSequence: m.seq, chatWrapper: m.wrapper, systemPrompt: sistema || undefined })
    try {
      // o tamanho já vem cortado do app (caber, em src/lib/llm.ts)
      const hist = resto.map(x => x.role === 'user' ? { type: 'user', text: String(x.content) } : { type: 'model', response: [String(x.content)] })
      if (hist.length) sessao.setChatHistory([...sessao.getChatHistory().filter(h => h.type === 'system'), ...hist])
      // resposta em formato obrigatório (pedidos de ação): o modelo só escolhe entre tarefas e compromissos que existem
      const grammar = opts.esquema ? await m.llama.createGrammarForJsonSchema(opts.esquema).catch(() => undefined) : undefined
      const texto = await sessao.prompt(String(ultima.content), {
        maxTokens: Math.min(Number(opts.maxTokens) || 900, 1500),
        temperature: opts.temperature ?? 0.3,
        // o padrão castiga palavras repetidas, e aí ele pulava ou trocava nomes e datas que tinha de copiar
        // (só frases longas repetidas são barradas, para ele não entrar em círculo)
        repeatPenalty: false, dryRepeatPenalty: { strength: 0.8, allowedLength: 10, lastTokens: 400 }, minP: 0.05,
        budgets: { thoughtTokens: 0 },
        ...(grammar ? { grammar } : {}),
        // resposta aparecendo palavra por palavra na conversa
        ...(aoPedaco ? { onTextChunk: t => { try { aoPedaco(t) } catch { /* janela fechou */ } } } : {}),
      })
      return texto.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
    } finally { sessao.dispose() }
  })
  fila = vez.catch(() => {})
  return vez
}

/** Para o teste do .exe no CI: o motor nativo abre? (e, se houver um modelo de teste, ele responde?) */
async function teste() {
  const llama = await abrirMotor()
  const r = { motor: 'ok', gpu: llama.gpu }
  const f = process.env.KAIROTEC_CEREBRO_TESTE
  if (f && fs.existsSync(f)) {
    salvarCfg({ arquivo: f })
    const t0 = Date.now()
    r.resposta = (await conversar([{ role: 'system', content: 'Responda em português, numa frase curta.' }, { role: 'user', content: 'Qual é a capital do Brasil?' }], { maxTokens: 60 })).slice(0, 200)
    r.segundos = Math.round((Date.now() - t0) / 1000)
    if (!r.resposta) throw new Error('o cérebro não respondeu')
  }
  return r
}

/** Aquece: carrega o modelo e já lê as instruções antes da primeira pergunta (chamado quando a conversa abre). */
async function aquecer(instrucoes) {
  if (tamanho(caminhoModelo()) < MIN_BYTES) return estado()
  try {
    const m = await carregar()
    if (instrucoes && m.fixo !== instrucoes) { const vez = fila.then(() => lerInstrucoes(m, instrucoes)); fila = vez.catch(() => {}); await vez }
  } catch (e) { erro = String(e?.message || e) }
  return estado()
}

module.exports = { estado, baixar, escolherArquivo, conversar, descarregar, teste, aquecer }
