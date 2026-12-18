/**
 * Cada roupinha da Kai traz um tema completo: fundo, cores e a Kai já vestida.
 * O tema fica na pasta "Roupas da Kai" do seletor de temas.
 */
export interface TemaRoupa { id: string; roupa: string; name: string; dark: boolean; c: [string, string, string] }
export const TEMAS_ROUPA: TemaRoupa[] = [
  { id: 'show', roupa: 'fone', name: 'Show 🎧', dark: true, c: ['#0f0a1a', '#5a1f6b', '#ff6ad5'] },
  { id: 'praia', roupa: 'oculos', name: 'Praia 😎', dark: false, c: ['#fff8ec', '#1aa3b5', '#0a7f90'] },
  { id: 'festa', roupa: 'festa', name: 'Festa 🥳', dark: true, c: ['#140a1e', '#6b2a8f', '#ffcf3f'] },
  { id: 'escritorio', roupa: 'gravata', name: 'Escritório 👔', dark: false, c: ['#f3f5f9', '#3f66b8', '#2a4f9a'] },
  { id: 'realeza', roupa: 'coroa', name: 'Realeza 👑', dark: true, c: ['#12071c', '#4a1a6b', '#f5c542'] },
  { id: 'espaco', roupa: 'astronauta', name: 'Espaço 🚀', dark: true, c: ['#04060f', '#1a2a5a', '#ff8a3d'] },
  { id: 'primavera', roupa: 'flor', name: 'Primavera 🌼', dark: false, c: ['#fbfaee', '#c9a227', '#8a6a00'] },
  { id: 'cozinha', roupa: 'chef', name: 'Cozinha 👩‍🍳', dark: false, c: ['#fff7f0', '#d9553f', '#b8322a'] },
  { id: 'magia', roupa: 'mago', name: 'Magia 🧙', dark: true, c: ['#0d0a24', '#2e2580', '#9d8bff'] },
  { id: 'atelie', roupa: 'boina', name: 'Ateliê 🎨', dark: false, c: ['#fbf6f1', '#d9653f', '#b5401f'] },
]
const POR_ID = Object.fromEntries(TEMAS_ROUPA.map(t => [t.id, t]))
/** A roupinha que a Kai veste neste tema (ou nada, se o tema não é de roupa). */
export const roupaDoTema = (tema: string): string | undefined => POR_ID[tema]?.roupa
/** O tema que vem junto com esta roupinha. */
export const temaDaRoupa = (roupa: string) => TEMAS_ROUPA.find(t => t.roupa === roupa)
