/*
 * Carta do dia: um recado curto da Kai, o mesmo o dia inteiro e em todos os aparelhos.
 * Recado novo: uma linha em CARTAS (nome da carta, recado e um gesto pequeno para hoje).
 */
export interface Carta { nome: string; recado: string; gesto: string }
const c = (nome: string, recado: string, gesto: string): Carta => ({ nome, recado, gesto })
export const CARTAS: Carta[] = [
  c('O Primeiro Passo', 'Começar vale mais do que começar perfeito.', 'Faça só os 5 primeiros minutos da tarefa que você está adiando.'),
  c('A Pausa', 'Descansar também faz parte do trabalho.', 'Levante, tome água e olhe para longe por um minuto.'),
  c('A Lanterna', 'Você não precisa ver o caminho todo, só o próximo trecho.', 'Escreva qual é o próximo passo, e só ele.'),
  c('O Jardim', 'O que você cuida um pouquinho por dia, cresce.', 'Dê 10 minutos para algo que importa a longo prazo.'),
  c('A Maré', 'Tem dia cheio e tem dia vazio, e os dois passam.', 'Troque uma cobrança por uma gentileza com você.'),
  c('A Chave', 'Às vezes a porta só precisa de uma pergunta.', 'Peça ajuda em uma coisa que está travada.'),
  c('O Equilibrista', 'Dizer não para uma coisa é dizer sim para outra.', 'Tire uma tarefa de hoje sem culpa.'),
  c('A Estrela', 'Você já fez coisas difíceis antes. Esta é só mais uma.', 'Lembre de uma conquista deste mês.'),
  c('O Espelho', 'Fale com você como falaria com alguém querido.', 'Diga em voz alta uma coisa que você fez bem.'),
  c('A Ponte', 'Uma mensagem simples resolve o que uma semana de silêncio complica.', 'Responda aquela mensagem que ficou para depois.'),
  c('A Semente', 'Ideia pequena também é ideia.', 'Anote uma ideia antes que ela fuja.'),
  c('O Relógio', 'Nem tudo que é urgente é importante.', 'Escolha as suas 3 de hoje e deixe o resto esperar.'),
  c('A Montanha', 'De longe assusta. De perto, é um degrau de cada vez.', 'Quebre uma tarefa grande em três pedaços.'),
  c('O Chá', 'Fazer com calma também é fazer.', 'Faça uma coisa só, sem abrir mais nada.'),
  c('A Janela', 'Uma mudança de ar muda a ideia também.', 'Abra a janela ou dê uma voltinha curta.'),
  c('O Tesouro', 'O melhor do dia costuma ser pequeno.', 'Repare em uma coisa boa e guarde no Diário.'),
  c('A Vassoura', 'Mesa limpa, cabeça mais leve.', 'Arrume um cantinho por 5 minutos.'),
  c('O Mapa', 'Quem revê a rota se perde menos.', 'Dê uma olhada na sua semana e ajuste uma coisa.'),
  c('A Lua', 'Nem toda fase é de brilhar cheia.', 'Escolha hoje uma hora para parar, e pare.'),
  c('O Sol', 'Sua energia tem hora certa. Use bem essa hora.', 'Coloque o mais difícil no seu melhor horário.'),
  c('A Âncora', 'Quando tudo balança, volte para o básico.', 'Água, comida, respirar fundo. Nessa ordem.'),
  c('O Laço', 'Terminar é um presente para o seu eu de amanhã.', 'Feche uma coisa que está quase pronta.'),
  c('A Bússola', 'Se tudo parece importante, pergunte para que serve.', 'Escreva em uma frase o que você quer desta semana.'),
  c('O Vento', 'Plano bom é plano que muda quando precisa.', 'Mude uma data que já não faz sentido.'),
  c('A Coruja', 'Escutar rende mais do que ter razão.', 'Faça uma pergunta a mais antes de responder.'),
  c('O Fio', 'Constância não é todo dia perfeito, é voltar.', 'Retome um hábito que escapou, sem recomeçar do zero.'),
  c('A Concha', 'Silêncio também é um lugar.', 'Fique 10 minutos sem notificações.'),
  c('O Balão', 'Dá para soltar o que não é seu para carregar.', 'Risque da cabeça uma preocupação que não depende de você.'),
  c('A Receita', 'O que deu certo uma vez merece ser anotado.', 'Escreva como você fez algo que funcionou.'),
  c('O Convite', 'Alegria também entra na agenda.', 'Marque uma coisa gostosa para esta semana.'),
  c('A Coroa', 'Comemore antes de correr para a próxima.', 'Conte para alguém algo que você terminou.'),
]
/** Dias corridos no calendário local: vira à meia-noite daqui e não pula no horário de verão. */
export const numeroDoDia = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
/** Passo 12 (sem divisor comum com 31): passa por todas antes de repetir, sem seguir a ordem da lista. */
export const cartaDoDia = (d = new Date()): Carta => CARTAS[numeroDoDia(d) * 12 % CARTAS.length]
/** "carta do dia", "tira uma carta pra mim" (as cartas, no plural, continuam sendo o truque). */
export const pedeCarta = (frase: string) => frase.trim().split(/\s+/).length <= 8 && /\bcarta do dia\b|\b(?:tira|puxa|sorteia|abre|quero|mostra) (?:a |uma |a minha |minha )?carta\s*(?:$|pra mim|para mim|kai|[!?.,])/i.test(frase.trim())
export const abrirCarta = () => window.dispatchEvent(new Event('kairotec:carta'))
