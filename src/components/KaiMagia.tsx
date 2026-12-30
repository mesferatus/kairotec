import { km } from './kaiCalma'
import { ehTruque } from '../lib/truques'

/*
 * O que aparece em volta da Kai durante um truque (coordenadas 0–64, como o resto dela).
 * Tudo toca uma vez e some: nada aqui repete sem fim, para não pesar no celular.
 */
const estrelinha = (x: number, y: number, k: number, c: string, key?: number | string) =>
  <path key={key} transform={`translate(${x} ${y}) scale(${k})`} d="M0-10C1.5-3 3-1.5 10 0C3 1.5 1.5 3 0 10C-1.5 3-3 1.5-10 0C-3-1.5-1.5-3 0-10Z" fill={c} />
/** Borboletinha de frente, com as asas abertas. */
export const Borboleta = ({ x, y, k = 1, c, c2 = '#fff' }: { x: number; y: number; k?: number; c: string; c2?: string }) => <g transform={`translate(${x} ${y}) scale(${k})`}>
  <path d="M0 0C-3-7-10-8-9-2C-9 1-5 2-1 1C-6 2-7 7-4 7C-2 7 0 4 0 1C0 4 2 7 4 7C7 7 6 2 1 1C5 2 9 1 9-2C10-8 3-7 0 0Z" fill={c} /><circle cx="-5.6" cy="-2.6" r="1.4" fill={c2} opacity=".8" /><circle cx="5.6" cy="-2.6" r="1.4" fill={c2} opacity=".8" />
  <path d="M0-2V4M0-2L-2-5M0-2L2-5" stroke="#3a2a4a" strokeWidth=".9" strokeLinecap="round" /></g>
/** Surge, fica e some junto com o truque. */
const passa = (duration: number, delay = 0) => ({ initial: { opacity: 0 }, animate: { opacity: [0, 1, 1, 0] }, transition: { duration, delay, times: [0, .15, .8, 1] } })
/** Centro fixo para peças que giram: o giro usa o meio do desenho. */
const Eixo = ({ r }: { r: number }) => <circle r={r} fill="none" />
const CORPO = 'M32 13c13 0 22 9.5 22 22.5S45.5 57 32 57 10 48.5 10 35.5 19 13 32 13z'
const OURO = '#ffd36b', LILAS = '#b79bff', AGUA = '#7fe0e0', ROSA = '#ff9fd0'

export function MagiaAtras({ act }: { act?: string }) {
  if (!ehTruque(act)) return null
  switch (act) {
    case 'levita': return <km.g {...passa(3.4)}><ellipse cx="32" cy="70" rx="24" ry="5" fill={LILAS} opacity=".3" /><ellipse cx="32" cy="70" rx="15" ry="3" fill="#fff" opacity=".45" />
      <circle cx="32" cy="35" r="30" fill={LILAS} opacity=".16" /><circle cx="32" cy="35" r="30" fill="none" stroke={LILAS} strokeWidth="1.2" strokeDasharray="2 4" /></km.g>
    case 'feitico': return <km.g {...passa(2.8)}><g transform="translate(32 58) scale(1 .34)">
      <circle r="36" fill={LILAS} opacity=".22" /><circle r="36" fill="none" stroke={OURO} strokeWidth="2.6" /><circle r="29" fill="none" stroke={OURO} strokeWidth="1.4" />
      <km.g initial={{ rotate: 0 }} animate={{ rotate: 240 }} transition={{ duration: 2.8, ease: 'easeInOut' }}><Eixo r={29} />
        <path d="M0-29L25 14.5H-25Z M0 29L-25-14.5H25Z" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />{[0, 60, 120, 180, 240, 300].map(a => <circle key={a} cx={Math.sin(a * Math.PI / 180) * 32.5} cy={-Math.cos(a * Math.PI / 180) * 32.5} r="2.6" fill={AGUA} />)}</km.g></g></km.g>
    case 'gemeas': return <g>{[-1, 1].map(l => <km.g key={l} initial={{ x: 0, opacity: 0 }} animate={{ x: [0, 44 * l, 44 * l, 44 * l, 0], y: [0, 0, -7, 0, 0], opacity: [0, .95, .95, .95, 0] }} transition={{ duration: 3, times: [0, .25, .5, .72, 1], ease: 'easeInOut' }}>
      <path d={CORPO} fill="var(--kai-body)" /><path d="M21 37q4-5 8 0M35 37q4-5 8 0M28.5 44.5q3.5 3.6 7 0" stroke="var(--kai-ink)" strokeWidth="2.4" fill="none" strokeLinecap="round" /></km.g>)}</g>
    case 'renasce': return <km.g initial={{ opacity: 0, scale: .3 }} animate={{ opacity: [0, 1, 1, 0], scale: [.3, 1, 1.12, 1.25] }} transition={{ duration: 1.5, delay: .7 }}>
      <path d="M32-14C44 2 58 8 58 34C58 54 46 64 32 64S6 54 6 34C6 22 12 16 15 6C20 10 22 14 23 18C28 10 32 0 32-14Z" fill="#ff7a3d" /><path d="M32 4C40 14 50 20 50 38C50 54 42 62 32 62S14 54 14 38C14 30 18 25 20 19C24 22 26 25 27 28C31 21 33 14 32 4Z" fill={OURO} /></km.g>
    default: return null
  }
}

export function MagiaFrente({ act }: { act?: string }) {
  if (!ehTruque(act)) return null
  switch (act) {
    case 'levita': return <km.g initial={{ rotate: 0, opacity: 0 }} animate={{ rotate: 360, opacity: [0, 1, 1, 0] }} transition={{ duration: 3.4, ease: 'linear' }}>
      <g transform="translate(32 35)"><Eixo r={31} />{[OURO, AGUA, ROSA].map((c, i) => <g key={c} transform={`rotate(${i * 120}) translate(0 -31)`}><circle r="4.4" fill={c} opacity=".35" /><circle r="2.6" fill={c} /></g>)}</g></km.g>
    case 'feitico': return <g>{[[8, 50, OURO], [20, 56, AGUA], [44, 56, ROSA], [56, 50, OURO], [32, 58, '#fff']].map(([x, y, c], i) => <km.g key={i} initial={{ y: 0, opacity: 0 }} animate={{ y: -50 - i % 3 * 8, opacity: [0, 1, 0] }} transition={{ duration: 1.5, delay: .3 + i * .22, ease: 'easeOut' }}>{estrelinha(x as number, y as number, .42, c as string)}</km.g>)}</g>
    case 'teleporta': return <km.g initial={{ rotate: 0, opacity: 0 }} animate={{ rotate: 540, opacity: [0, 1, 0, 0, 1, 0] }} transition={{ duration: 2.4 }}><g transform="translate(32 35)" fill="none" strokeLinecap="round"><Eixo r={30} />
      <path d="M0-30A30 30 0 0 1 28-10M0 30A30 30 0 0 1-28 10" stroke={LILAS} strokeWidth="3.4" /><path d="M22-8A23 23 0 0 1 10 21M-22 8A23 23 0 0 1-10-21" stroke={AGUA} strokeWidth="2.4" /></g></km.g>
    case 'bola': return <km.g {...passa(3.4)}><circle cx="32" cy="58" r="17" fill={LILAS} opacity=".22" /><path d="M21 69Q32 63 43 69L46 74H18Z" fill="#c9962e" /><circle cx="32" cy="58" r="12.5" fill="#6a4fc9" /><circle cx="32" cy="58" r="12.5" fill="none" stroke="#e3d8ff" strokeWidth="1.2" />
      <km.g initial={{ rotate: 0 }} animate={{ rotate: 300 }} transition={{ duration: 3.4, ease: 'easeInOut' }}><g transform="translate(32 58)"><Eixo r={11} /><path d="M-8 2Q-3-7 4-4T8 3Q2 8-3 4" stroke={ROSA} strokeWidth="2.6" fill="none" strokeLinecap="round" opacity=".85" /><path d="M-5-6Q2-9 7-2" stroke={AGUA} strokeWidth="1.8" fill="none" strokeLinecap="round" /></g></km.g>
      <km.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 0, 1.3, 1], opacity: [0, 0, 1, 1] }} transition={{ duration: 2.4, times: [0, .5, .8, 1] }}>{estrelinha(32, 58, .75, OURO)}</km.g><path d="M24.5 53q2-4.5 6-5.2" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".85" /></km.g>
    case 'cartas': return <g>{[-2, -1, 0, 1, 2].map(i => <km.g key={i} initial={{ x: 0, y: 26, rotate: 0, opacity: 0 }} animate={{ x: [0, i * 13, i * 13, 0], y: [26, Math.abs(i) * 3.5, Math.abs(i) * 3.5, 26], rotate: [0, i * 13, i * 13, 0], opacity: [0, 1, 1, 0] }} transition={{ duration: 3.2, times: [0, .25, .8, 1], ease: 'easeInOut' }}>
      <path d="M27-24h10a1.5 1.5 0 0 1 1.5 1.5v15a1.5 1.5 0 0 1-1.5 1.5h-10a1.5 1.5 0 0 1-1.5-1.5v-15a1.5 1.5 0 0 1 1.5-1.5z" fill={i ? '#5a2a6e' : '#fff6dc'} stroke={OURO} strokeWidth="1" />
      {i ? <path d="M32-21L35.5-15L32-9L28.5-15Z" fill="none" stroke={OURO} strokeWidth=".9" /> : <><circle cx="32" cy="-15" r="2.8" fill="#e8a020" />{[0, 45, 90, 135, 180, 225, 270, 315].map(a => <path key={a} d="M32-19v-1.6" stroke="#e8a020" strokeWidth="1" strokeLinecap="round" transform={`rotate(${a} 32 -15)`} />)}</>}</km.g>)}</g>
    case 'vassoura': return <g><path d="M4 62L52 50" stroke="#8a5a30" strokeWidth="3.2" strokeLinecap="round" /><path d="M8 57.5Q-6 55-14 62Q-10 63-12 66Q-7 66-8 70Q2 70 9.5 64.5Z" fill="#e0b050" stroke="#b07f28" strokeWidth=".9" strokeLinejoin="round" /><path d="M8.5 57.2l1.8 7" stroke="#c0405a" strokeWidth="2.4" strokeLinecap="round" /></g>
    case 'some': return <km.g initial={{ opacity: 0, y: 4 }} animate={{ opacity: [0, 0, 1, 1, 0], y: [4, 4, 0, -2, -4] }} transition={{ duration: 3, times: [0, .25, .4, .75, 1] }}><path d="M50-10h20a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5h-13l-5 5v-5h-2a5 5 0 0 1-5-5v-5a5 5 0 0 1 5-5z" fill="#fff" stroke="#8d86b5" strokeWidth="1" />
      <text x="60" y="1" fontSize="9" fontWeight="700" textAnchor="middle" fill="#4a4470">buu!</text></km.g>
    case 'pocao': return <g><km.g initial={{ opacity: 0, x: 8, rotate: 0 }} animate={{ opacity: [0, 1, 1, 0], x: [8, 0, 0, 6], rotate: [0, -62, -62, 0] }} transition={{ duration: 1.5, times: [0, .35, .8, 1] }}><path d="M46 34h5v5q6 2 6 8a8.5 8.5 0 0 1-17 0q0-6 6-8z" fill="#e4fff2" stroke="#4f9a7a" strokeWidth="1.1" /><path d="M41 45h15q1 9-7.5 9T41 45z" fill="#54d98c" /><path d="M46 31.5h5v3h-5z" fill="#a8703a" /></km.g>
      {[[20, 4], [34, -2], [46, 5], [27, -8]].map(([x, y], i) => <km.circle key={i} cx={x} cy={y} r={2.2 + i % 2} fill="#54d98c" fillOpacity=".4" stroke="#54d98c" strokeWidth="1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: [0, 1, 0], y: [10, -10] }} transition={{ duration: 1.1, delay: 1.5 + i * .25 }} />)}</g>
    case 'borboletas': return <g>{[[-6, 14, ROSA, 1], [68, 8, AGUA, -1], [30, -14, OURO, 1], [68, 50, LILAS, -1], [-4, 52, '#a5ecc8', 1]].map(([x, y, c, l], i) => <km.g key={i} initial={{ opacity: 0, x: -30 * (l as number), y: 24 }} animate={{ opacity: [0, 1, 1, 1, 0], x: [-30 * (l as number), 0, 5 * (l as number), -3, 26 * (l as number)], y: [24, 0, -6, 2, -34] }} transition={{ duration: 3.4, delay: i * .1, ease: 'easeInOut' }}>
      <km.g animate={{ scaleX: [1, .35, 1] }} transition={{ duration: .34, repeat: 9 }}><Borboleta x={x as number} y={y as number} k={1.15} c={c as string} /></km.g></km.g>)}</g>
    case 'desejo': return <g><km.g initial={{ x: -46, y: -20, opacity: 0 }} animate={{ x: [-46, 58], y: [-20, 14], opacity: [0, 1, 1, 0] }} transition={{ duration: 1.3, delay: .3, ease: 'easeIn' }}><path d="M30-14L-4-27L31-10Z" fill={OURO} opacity=".55" /><path d="M30-13L10-20.5L31-11Z" fill="#fff" opacity=".8" />{estrelinha(33, -11, .85, OURO)}</km.g>
      {[[14, -4], [32, -12], [50, -3]].map(([x, y], i) => <km.g key={i} initial={{ opacity: 0, scale: .2 }} animate={{ opacity: [0, 1, 0], scale: [.2, 1.1, .5] }} transition={{ duration: 1.1, delay: 1.6 + i * .18 }}>{estrelinha(x, y, .5, ['#fff', OURO, AGUA][i])}</km.g>)}</g>
    case 'renasce': return <km.g initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1, 0] }} transition={{ duration: 2.4, times: [0, .4, .6, 1] }} fill="#ffb64d">{[[6, 22], [58, 18], [18, -4], [46, -8], [2, 44], [62, 42]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.6 + i % 3 * .5} />)}</km.g>
    default: return null
  }
}
