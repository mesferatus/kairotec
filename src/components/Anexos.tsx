import { useEffect, useState } from 'react'
import type { Anexo } from '../lib/types'
import { apagarAnexo, guardarAnexo, lerAnexo, tamanho, LIMITE_MB } from '../lib/anexos'

/** Ao salvar ou cancelar: apaga do aparelho os arquivos que saíram (ou que foram anexados e cancelados). */
export function arrumarAnexos(antes: Anexo[] = [], depois: Anexo[] = []) {
  const fica = new Set(depois.map(a => a.id))
  for (const a of antes) if (!fica.has(a.id)) apagarAnexo(a.id).catch(() => {})
}
import { useAcoes } from '../lib/store'
import { logErro } from '../lib/diag'
import { Icon } from './ui'
import { Ic } from './Ic'

/** Lista de anexos de uma tarefa: adicionar arquivo, colar print (Ctrl+V), abrir e remover. */
export function Anexos({ value, onChange }: { value: Anexo[]; onChange: (v: Anexo[]) => void }) {
  const { toast } = useAcoes()
  const [aqui, setAqui] = useState<Record<string, boolean>>({}), [thumbs, setThumbs] = useState<Record<string, string>>({})
  useEffect(() => {
    let vivo = true; const urls: string[] = []
    Promise.all(value.map(async a => [a.id, await lerAnexo(a.id).catch(() => undefined)] as const)).then(xs => {
      if (!vivo) return
      setAqui(Object.fromEntries(xs.map(([id, b]) => [id, !!b])))
      setThumbs(Object.fromEntries(xs.filter(([, b]) => b?.type.startsWith('image/')).map(([id, b]) => { const u = URL.createObjectURL(b!); urls.push(u); return [id, u] })))
    })
    return () => { vivo = false; urls.forEach(u => URL.revokeObjectURL(u)) }
  }, [value])
  const add = async (files: (File | Blob)[], nomes?: string[]) => {
    const novos: Anexo[] = []
    for (const [i, f] of files.entries()) {
      try {
        const a = await guardarAnexo(f, nomes?.[i] ?? (f as File).name ?? 'print.png')
        // PDF: guarda o texto (até 8 mil letras) para a busca (Ctrl+K) achar o que está dentro dele
        if (f.type === 'application/pdf' || /\.pdf$/i.test(a.nome)) {
          try { const { pdfText } = await import('../lib/pdf'); const { text } = await pdfText(await f.arrayBuffer(), 30); const t = text.replace(/\s+/g, ' ').trim().slice(0, 8000); if (t) a.texto = t } catch { /* PDF só de imagem: sem texto */ }
        }
        novos.push(a)
      } catch (e) { logErro('anexo', e); toast(e instanceof Error ? e.message : 'Não deu para anexar') }
    }
    if (novos.length) { onChange([...value, ...novos]); toast(novos.length === 1 ? '📎 Anexado' : `📎 ${novos.length} anexos`) }
  }
  const abrir = async (a: Anexo) => {
    const b = await lerAnexo(a.id); if (!b) { toast('Esse arquivo está no outro aparelho'); return }
    const u = URL.createObjectURL(b), l = document.createElement('a')
    if (/^(image|application\/pdf|text)/.test(b.type)) { l.href = u; l.target = '_blank'; l.rel = 'noopener' } else { l.href = u; l.download = a.nome }
    l.click(); setTimeout(() => URL.revokeObjectURL(u), 60000)
  }
  const tirar = (a: Anexo) => onChange(value.filter(x => x.id !== a.id)) // o arquivo só é apagado ao salvar a tarefa
  return <div className="anexos" tabIndex={0} aria-label="Anexos. Cole um print com Ctrl+V"
    onPaste={e => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); add(fs, fs.map((f, i) => f.name && f.name !== 'image.png' ? f.name : `print-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}${i ? '-' + i : ''}.png`)) } }}
    onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); add([...e.dataTransfer.files]) }}>
    {value.map(a => <div key={a.id} className="anexo">
      {thumbs[a.id] ? <img src={thumbs[a.id]} alt="" /> : <span className="anexo-i"><Ic n="file-text" /></span>}
      <button type="button" className="anexo-n" onClick={() => abrir(a)} title={aqui[a.id] === false ? 'Guardado no outro aparelho' : 'Abrir'}>
        {a.nome}<small>{tamanho(a.tam)}{aqui[a.id] === false ? ' · no outro aparelho' : ''}</small></button>
      <button type="button" className="btn ghost sm icon" onClick={() => tirar(a)} aria-label={`Remover ${a.nome}`}><Icon n="x" s={14} /></button>
    </div>)}
    <div className="row wrap" style={{ gap: 8, alignItems: 'center' }}>
      <label className="btn sm ghost" style={{ cursor: 'pointer' }}><Ic n="paperclip" /> Anexar arquivo<input type="file" multiple hidden onChange={e => { add([...(e.target.files ?? [])]); e.target.value = '' }} /></label>
      <small className="muted">ou arraste aqui / cole um print (Ctrl+V) · até {LIMITE_MB} MB · fica neste aparelho</small>
    </div>
  </div>
}
