import type { Data } from './types'

/**
 * Lojinha da Kai: enfeites para escolher à vontade. Tudo é livre: não há preço nem espera.
 */
export type CategoriaLoja = 'festa' | 'pet' | 'aura' | 'som' | 'fundo'
export interface ItemLoja { id: string; cat: CategoriaLoja; nome: string; icone: string; desc: string }
export const ITENS_LOJA: ItemLoja[] = [
  { id: 'festa-coracoes', cat: 'festa', nome: 'Chuva de corações', icone: '💖', desc: 'Comemorações com corações caindo' },
  { id: 'festa-estrelas', cat: 'festa', nome: 'Chuva de estrelas', icone: '⭐', desc: 'Comemorações com estrelinhas' },
  { id: 'festa-flores', cat: 'festa', nome: 'Chuva de flores', icone: '🌸', desc: 'Comemorações com flores' },
  { id: 'festa-fogos', cat: 'festa', nome: 'Fogos de artifício', icone: '🎆', desc: 'Comemorações com fogos' },
  { id: 'pet-gato', cat: 'pet', nome: 'Gatinho', icone: '🐱', desc: 'Um gatinho fica do lado da Kai' },
  { id: 'pet-passaro', cat: 'pet', nome: 'Passarinho', icone: '🐦', desc: 'Um passarinho voa perto da Kai' },
  { id: 'pet-peixe', cat: 'pet', nome: 'Peixinho', icone: '🐟', desc: 'Um peixinho nada perto da Kai' },
  { id: 'pet-dino', cat: 'pet', nome: 'Dinossaurinho', icone: '🦖', desc: 'Um dino de estimação' },
  { id: 'aura-brilho', cat: 'aura', nome: 'Brilho dourado', icone: '✨', desc: 'A Kai brilha no canto da tela' },
  { id: 'aura-arco', cat: 'aura', nome: 'Aura arco-íris', icone: '🌈', desc: 'Uma aura colorida que gira' },
  { id: 'som-coin', cat: 'som', nome: 'Moedinha', icone: '🪙', desc: 'Concluir tarefa faz som de moeda' },
  { id: 'som-chime', cat: 'som', nome: 'Sininho', icone: '🔔', desc: 'Concluir tarefa toca um sininho' },
  { id: 'som-ding', cat: 'som', nome: 'Cristal', icone: '💎', desc: 'Concluir tarefa faz um “ding” de cristal' },
  { id: 'fundo-neve', cat: 'fundo', nome: 'Neve caindo', icone: '❄️', desc: 'Flocos de neve leves no fundo' },
  { id: 'fundo-estrelas', cat: 'fundo', nome: 'Estrelas cadentes', icone: '🌠', desc: 'Estrelinhas piscando no fundo' },
  { id: 'fundo-folhas', cat: 'fundo', nome: 'Folhas ao vento', icone: '🍃', desc: 'Folhinhas passando no fundo' },
  { id: 'fundo-bolhas', cat: 'fundo', nome: 'Bolhas', icone: '🫧', desc: 'Bolhas subindo devagar' },
  { id: 'fundo-chuva', cat: 'fundo', nome: 'Chuva fininha', icone: '🌧️', desc: 'Gotinhas de chuva no fundo' },
  { id: 'fundo-vagalumes', cat: 'fundo', nome: 'Vagalumes', icone: '✨', desc: 'Luzinhas flutuando devagar' },
  { id: 'fundo-confete', cat: 'fundo', nome: 'Confete', icone: '🎊', desc: 'Confete colorido caindo' },
  { id: 'pet-coelho', cat: 'pet', nome: 'Coelhinho', icone: '🐰', desc: 'Um coelhinho pula perto da Kai' },
  { id: 'festa-baloes', cat: 'festa', nome: 'Balões', icone: '🎈', desc: 'Comemorações com balões' },
  { id: 'pet-tartaruga', cat: 'pet', nome: 'Tartaruguinha', icone: '🐢', desc: 'Uma tartaruguinha calma' },
  { id: 'aura-flores', cat: 'aura', nome: 'Coroa de flores', icone: '🌼', desc: 'Florzinhas em volta da Kai' },
  { id: 'pet-abelha', cat: 'pet', nome: 'Abelhinha', icone: '🐝', desc: 'Uma abelhinha voa perto da Kai' },
  { id: 'festa-milho', cat: 'festa', nome: 'Pipoca de festa junina', icone: '🍿', desc: 'Comemorações com pipoca' },
  { id: 'pet-pinguim', cat: 'pet', nome: 'Pinguim', icone: '🐧', desc: 'Um pinguim de estimação' },
  { id: 'som-sino-vento', cat: 'som', nome: 'Sino dos ventos', icone: '🎐', desc: 'Concluir tarefa toca um sino dos ventos' },
  { id: 'pet-joaninha', cat: 'pet', nome: 'Joaninha', icone: '🐞', desc: 'Uma joaninha perto da Kai' },
  { id: 'festa-abobora', cat: 'festa', nome: 'Abóboras', icone: '🎃', desc: 'Comemorações com abóboras' },
  { id: 'aura-lua', cat: 'aura', nome: 'Luar', icone: '🌙', desc: 'A Kai fica na luz do luar' },
  { id: 'pet-rena', cat: 'pet', nome: 'Renazinha', icone: '🦌', desc: 'Uma renazinha do lado da Kai' },
  { id: 'festa-magia', cat: 'festa', nome: 'Bolas de cristal', icone: '🔮', desc: 'Comemorações com magia no ar' },
  { id: 'festa-borboletas', cat: 'festa', nome: 'Revoada de borboletas', icone: '🦋', desc: 'Comemorações com borboletas' },
  { id: 'pet-coruja', cat: 'pet', nome: 'Corujinha', icone: '🦉', desc: 'Uma coruja sábia perto da Kai' },
  { id: 'pet-dragao', cat: 'pet', nome: 'Dragãozinho', icone: '🐉', desc: 'Um dragãozinho de estimação' },
  { id: 'pet-fantasma', cat: 'pet', nome: 'Fantasminha', icone: '👻', desc: 'Um fantasminha camarada' },
  { id: 'pet-raposa', cat: 'pet', nome: 'Raposinha', icone: '🦊', desc: 'Uma raposinha esperta' },
  { id: 'aura-magia', cat: 'aura', nome: 'Névoa mágica', icone: '💜', desc: 'Um brilho lilás e azul em volta da Kai' },
  { id: 'aura-fogo', cat: 'aura', nome: 'Chama viva', icone: '🔥', desc: 'A Kai brilha como brasa' },
  { id: 'som-feitico', cat: 'som', nome: 'Feitiço', icone: '🪄', desc: 'Concluir tarefa solta um feitiço' },
  { id: 'fundo-luas', cat: 'fundo', nome: 'Luas e estrelas', icone: '🌙', desc: 'Luazinhas brilhando no fundo' },
  { id: 'fundo-borboletas', cat: 'fundo', nome: 'Borboletas', icone: '🦋', desc: 'Borboletas passeando no fundo' },
  { id: 'fundo-brasas', cat: 'fundo', nome: 'Brasas', icone: '🔥', desc: 'Faíscas subindo devagar' },
]
export const NOMES_CAT: Record<CategoriaLoja, string> = { festa: '🎉 Comemoração', pet: '🐾 Bichinho', aura: '✨ Brilho', som: '🔊 Som de concluir', fundo: '🌌 Fundo animado' }

/** O item em uso numa categoria (ou nada). */
export const itemEmUso = (d: Data, cat: CategoriaLoja): ItemLoja | undefined => {
  const id = d.settings.lojaUso?.[cat]
  return id ? ITENS_LOJA.find(i => i.id === id && i.cat === cat) : undefined
}
