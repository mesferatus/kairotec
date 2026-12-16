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

// Política de segurança de conteúdo (só na publicação; no modo dev o Vite precisa de script inline).
// Scripts só do próprio app (+ jsDelivr, de onde o OCR e a IA no aparelho baixam o motor). Conexões ficam
// abertas porque a Kai fala com o servidor que você escolher, e as integrações (GitHub, Microsoft, Notion…).
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src * data: blob:",
  "media-src * data: blob:",
  "connect-src 'self' * data: blob:",
  "frame-src 'self' https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')
const csp = (): Plugin => ({
  name: 'kairotec-csp', apply: 'build',
  transformIndexHtml: html => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
})

// https://vite.dev/config/
// Na publicação pelo GitHub Pages o app fica em /<nome-do-repo>/
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/',
  test: { include: ["src/**/*.test.ts"] },
  plugins: [react(), precache(), csp()],
})
