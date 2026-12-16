/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

// lista de todos os arquivos do app para o modo offline (o service worker baixa tudo na instalação)
const precache = (): Plugin => ({
  name: 'kairotec-precache', apply: 'build',
  generateBundle(_, bundle) {
    // a IA no aparelho (WebLLM, transformers, ~6 MB) fica de fora: é baixada e guardada só quando for usada,
    // assim cada atualização do app não rebaixa esses arquivos no celular
    const heavy = (f: string) => { const c = bundle[f]; return c.type === 'chunk' && Object.keys(c.modules).some(m => /@mlc-ai[\\/]web-llm|@huggingface[\\/]transformers|onnxruntime/.test(m)) }
    const files = Object.keys(bundle).filter(f => !/\.map$/.test(f) && !/tesseract|\.wasm$|ort-wasm/i.test(f) && !heavy(f))
    // o que fica de fora do precache (IA, OCR) mas continua valendo nesta versão, para o cache não apagar
    const lazy = Object.keys(bundle).filter(f => !/\.map$/.test(f) && !files.includes(f))
    this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify({ v: Date.now(), files, lazy }) })
  },
})

// https://vite.dev/config/
// Na publicação pelo GitHub Pages o app fica em /<nome-do-repo>/
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/',
  test: { include: ["src/**/*.test.ts"] },
  plugins: [react(), precache()],
})
