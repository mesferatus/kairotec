// Confere se o modelo abre no node-llama-cpp (CPU) e responde em português.
import { getLlama, LlamaChatSession } from 'node-llama-cpp'

const arquivo = process.argv[2]
const llama = await getLlama({ gpu: false })
const model = await llama.loadModel({ modelPath: arquivo })
const context = await model.createContext({ contextSize: 2048 })
const session = new LlamaChatSession({ contextSequence: context.getSequence(), systemPrompt: 'Responda em português, numa frase curta.' })
const t0 = Date.now()
const r = await session.prompt('Qual é a capital do Brasil?', { maxTokens: 60, budgets: { thoughtTokens: 0 } })
console.log(`resposta (${Math.round((Date.now() - t0) / 1000)} s): ${r}`)
if (!/bras[ií]lia/i.test(r)) { console.error('resposta inesperada'); process.exit(1) }
