import { useMemo, useRef, useState, type PointerEvent as PE, type WheelEvent as WE } from 'react'
import { motion } from 'framer-motion'
import type { Note } from '../lib/types'
import { iconePagina } from '../lib/comIcones'

type Tipo = 'filho' | 'link' | 'tag'
type No = { n: Note; x: number; y: number; deg: number }

/**
 * Mapa de como as páginas se ligam: subpáginas, links [[ ]] e etiquetas em comum.
 * Layout de forças simples, calculado uma vez; a vista se ajusta ao que existe (poucas páginas ficam grandes, não perdidas no meio).
 */
function layoutGraph(notes: Note[]) {
  const ns = notes.filter(n => !n.trashed && !notes.find(p => p.id === n.parentId)?.db).slice(0, 150)
  const byTitle = new Map(ns.map(n => [n.title.trim().toLowerCase(), n.id]))
  const edges: [string, string, Tipo][] = []
  const tem = new Set<string>()
  const add = (a: string, b: string, t: Tipo) => { const k = [a, b].sort().join('|'); if (a === b || tem.has(k)) return; tem.add(k); edges.push([a, b, t]) }
  for (const n of ns) {
    if (n.parentId && ns.some(p => p.id === n.parentId)) add(n.parentId, n.id, 'filho')
    for (const m of n.body.matchAll(/\[\[([^\]]+)\]\]/g)) { const t = byTitle.get(m[1].trim().toLowerCase()); if (t) add(n.id, t, 'link') }
  }
  // etiquetas em comum: liga em corrente (a→b→c) para não virar um emaranhado
  const porTag = new Map<string, string[]>()
  for (const n of ns) for (const t of n.tags ?? []) porTag.set(t, [...(porTag.get(t) ?? []), n.id])
  for (const ids of porTag.values()) for (let i = 1; i < ids.length; i++) add(ids[i - 1], ids[i], 'tag')

  const W = 800, H = 560
  const pos = new Map(ns.map((n, i) => { const a = i * 2.39996; const r = 40 + 26 * Math.sqrt(i); return [n.id, { x: W / 2 + r * Math.cos(a), y: H / 2 + r * Math.sin(a), vx: 0, vy: 0 }] }))
  const deg = new Map<string, number>(); for (const [a, b] of edges) { deg.set(a, (deg.get(a) ?? 0) + 1); deg.set(b, (deg.get(b) ?? 0) + 1) }
  for (let it = 0; it < 260; it++) {
    const k = 1 - it / 260
    for (const a of ns) for (const b of ns) { if (a.id >= b.id) continue
      const p = pos.get(a.id)!, q = pos.get(b.id)!; let dx = p.x - q.x, dy = p.y - q.y; const d2 = Math.max(80, dx * dx + dy * dy), f = 5200 / d2
      const d = Math.sqrt(d2); dx /= d; dy /= d; p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f }
    for (const [a, b, t] of edges) { const p = pos.get(a)!, q = pos.get(b)!; const dx = q.x - p.x, dy = q.y - p.y; const d = Math.sqrt(dx * dx + dy * dy) || 1, f = (d - (t === 'tag' ? 130 : 100)) * .03
      p.vx += dx / d * f; p.vy += dy / d * f; q.vx -= dx / d * f; q.vy -= dy / d * f }
    for (const p of pos.values()) { p.vx += (W / 2 - p.x) * .004; p.vy += (H / 2 - p.y) * .004; p.x += p.vx * k; p.y += p.vy * k; p.vx *= .5; p.vy *= .5 }
  }
  const nodes: No[] = ns.map(n => ({ n, ...pos.get(n.id)!, deg: deg.get(n.id) ?? 0 }))
  // a vista enquadra o que existe, com margem para os nomes; nunca menor que 420×300 (duas páginas não viram gigantes)
  const xs = nodes.map(p => p.x), ys = nodes.map(p => p.y)
  let x0 = Math.min(...xs) - 90, x1 = Math.max(...xs) + 90, y0 = Math.min(...ys) - 60, y1 = Math.max(...ys) + 70
  if (x1 - x0 < 420) { const c = (x0 + x1) / 2; x0 = c - 210; x1 = c + 210 }
  if (y1 - y0 < 300) { const c = (y0 + y1) / 2; y0 = c - 150; y1 = c + 150 }
  return { nodes, edges, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } }
}

const raio = (deg: number) => 16 + Math.min(14, deg * 3)

export function PageMap({ notes, open, current }: { notes: Note[]; open: (id: string) => void; current?: string }) {
  const g = useMemo(() => layoutGraph(notes), [notes])
  const [hov, setHov] = useState<string>()
  const [vista, setVista] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const arr = useRef<{ px: number; py: number; v: { x: number; y: number; w: number; h: number }; moveu: boolean } | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const vb = vista ?? g.box
  const near = new Set(hov ? g.edges.filter(e => e[0] === hov || e[1] === hov).flatMap(e => [e[0], e[1]]) : [])
  const P = new Map(g.nodes.map(x => [x.n.id, x]))
  if (!g.nodes.length) return <div className="muted" style={{ padding: 20 }}>Crie páginas e ligue com [[ para ver o mapa.</div>
  const soltas = g.nodes.filter(x => !x.deg).length
  const cont = { link: g.edges.filter(e => e[2] === 'link').length, filho: g.edges.filter(e => e[2] === 'filho').length, tag: g.edges.filter(e => e[2] === 'tag').length }

  const zoom = (f: number, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) => {
    const w = Math.max(200, Math.min(g.box.w * 3, vb.w * f)), k = w / vb.w
    setVista({ x: cx - (cx - vb.x) * k, y: cy - (cy - vb.y) * k, w, h: vb.h * k })
  }
  const roda = (e: WE<SVGSVGElement>) => {
    const r = svg.current?.getBoundingClientRect(); if (!r) return
    zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, vb.x + (e.clientX - r.left) / r.width * vb.w, vb.y + (e.clientY - r.top) / r.height * vb.h)
  }
  const desce = (e: PE<SVGSVGElement>) => { arr.current = { px: e.clientX, py: e.clientY, v: vb, moveu: false } }
  const move = (e: PE<SVGSVGElement>) => {
    const a = arr.current, r = svg.current?.getBoundingClientRect(); if (!a || !r) return
    const dx = e.clientX - a.px, dy = e.clientY - a.py
    if (!a.moveu && Math.hypot(dx, dy) < 4) return
    if (!a.moveu) { a.moveu = true; svg.current?.setPointerCapture(e.pointerId) }
    setVista({ ...a.v, x: a.v.x - dx / r.width * a.v.w, y: a.v.y - dy / r.height * a.v.h })
  }
  const sobe = () => { setTimeout(() => { arr.current = null }, 0) }

  return <div className="pmap-w">
    <div className="pmap-bar">
      <span className="muted">{g.nodes.length} {g.nodes.length === 1 ? 'página' : 'páginas'} · {cont.link} links · {cont.filho} subpáginas · {cont.tag} por etiqueta{soltas ? ` · ${soltas} sem ligação` : ''}</span>
      <span className="pmap-zoom">
        <button className="btn sm ghost" onClick={() => zoom(1 / 1.3)} aria-label="Aproximar">＋</button>
        <button className="btn sm ghost" onClick={() => zoom(1.3)} aria-label="Afastar">－</button>
        <button className="btn sm ghost" onClick={() => setVista(null)}>Centralizar</button>
      </span>
    </div>
    <svg ref={svg} className="pmap" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" onWheel={roda} onPointerDown={desce} onPointerMove={move} onPointerUp={sobe} onPointerCancel={sobe}>
      {g.edges.map(([a, b, k], i) => { const p = P.get(a)!, q = P.get(b)!, on = !!hov && near.has(a) && near.has(b)
        return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={on ? 'var(--accent)' : k === 'tag' ? 'color-mix(in srgb, var(--muted) 45%, transparent)' : 'color-mix(in srgb, var(--accent) 55%, var(--line))'}
          strokeWidth={k === 'link' ? 2.4 : 1.6} strokeDasharray={k === 'filho' ? '6 5' : k === 'tag' ? '2 5' : ''} strokeLinecap="round" /> })}
      {g.nodes.map(({ n, x, y, deg }, i) => { const r = raio(deg), nome = (n.title || 'Sem título').slice(0, 26), w = Math.max(40, nome.length * 7 + 18), apagado = !!hov && !near.has(n.id) && hov !== n.id
        return <motion.g key={n.id} className="pmap-no" initial={{ opacity: 0, scale: .5 }} animate={{ opacity: apagado ? .3 : 1, scale: 1 }} transition={{ delay: Math.min(i * .015, .6) }}
          style={{ cursor: 'pointer', transformOrigin: `${x}px ${y}px` }} onClick={() => { if (!arr.current?.moveu) open(n.id) }} onMouseEnter={() => setHov(n.id)} onMouseLeave={() => setHov(undefined)}>
          <title>{n.title || 'Sem título'}</title>
          <circle cx={x} cy={y} r={r + 5} fill="var(--accent)" opacity={n.id === current || hov === n.id ? .22 : 0} />
          <circle cx={x} cy={y} r={r} fill={n.id === current ? 'var(--accent)' : 'var(--card-2)'} stroke="var(--accent)" strokeWidth={2} />
          {typeof iconePagina(n.icon) === 'string' ? <text x={x} y={y + r * .36} textAnchor="middle" fontSize={r * .95}>{n.icon}</text>
            : <g transform={`translate(${x - r * .55} ${y - r * .55})`} style={{ fontSize: r * .95 }}>{iconePagina(n.icon)}</g>}
          <rect x={x - w / 2} y={y + r + 6} width={w} height={22} rx={11} fill="var(--panel)" stroke="var(--line)" />
          <text x={x} y={y + r + 21} textAnchor="middle" fontSize={12.5} fontWeight={600} fill="var(--text)">{nome}</text>
        </motion.g> })}
    </svg>
    <div className="pmap-leg"><span><i className="l-link" />link [[ ]]</span><span><i className="l-filho" />subpágina</span><span><i className="l-tag" />mesma etiqueta</span><span>bolinha maior = mais ligações · roda do mouse aproxima · arraste para mover</span></div>
  </div>
}
