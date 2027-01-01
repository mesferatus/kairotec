// Central de ajuda: "Como faço…" com as funções que ficam escondidas.
export interface Ajuda { t: string; r: string; g: string; /** outras palavras com que se pergunta isto (a busca e a Kai usam) */ k?: string }

export const AJUDA: Ajuda[] = [
  { g: 'Começo', t: 'Criar uma tarefa, evento ou nota rápido', r: 'Toque no ＋ (ou Ctrl+N no PC) e escreva do seu jeito: “reunião amanhã 14h”, “relatório sexta !alta #bi @Projeto”. A Kai entende data, hora, prioridade, etiqueta e projeto.' },
  { g: 'Começo', t: 'Apagar os dados de exemplo', r: 'No Início, na faixa “dados de exemplo”, toque em “Apagar exemplos”. O que você criou fica.' },
  { g: 'Começo', t: 'Rever as dicas da Kai', r: 'Ajustes → Ajuda e app → “Tour com a Kai”.' },
  { g: 'Busca', t: 'Achar qualquer coisa', r: 'Ctrl+K (ou a lupa). Filtros: @projeto, #etiqueta, prazo:hoje, prazo:semana, tipo:nota. Também busca dentro de PDFs anexados.' },
  { g: 'Tarefas', t: 'Mudar várias tarefas de uma vez', r: 'No quadro, segure Ctrl (ou Shift) e clique nas tarefas. Aparece uma barra para mudar status, prazo, projeto ou apagar.' },
  { g: 'Tarefas', t: 'Subtarefas e dependências', r: 'Abra a tarefa: em “Mais opções”, “Subtarefas” cria tarefas filhas com prazo próprio e “Só começa depois de” diz o que precisa terminar antes.' },
  { g: 'Tarefas', t: 'Tarefa que se repete', r: 'Na tarefa, escolha “Repetir”. Marque “contar a partir do dia em que eu fizer” para a próxima só nascer quando você concluir.', k: 'repetir recorrente toda semana todo mes diaria automatica' },
  { g: 'Tarefas', t: 'Menu rápido da tarefa', r: 'Clique com o botão direito (PC) ou segure o cartão (celular): concluir, adiar, mover, duplicar, apagar.' },
  { g: 'Tarefas', t: 'Ver como tabela, linha do tempo ou matriz', r: 'Em Entregas, use os botões do topo: Quadro, Lista (tabela com colunas que você escolhe), Matriz (urgente × importante) e Linha (Gantt).', k: 'gantt cronograma visualizar kanban eisenhower' },
  { g: 'Agenda', t: 'Arrastar tarefa para um horário', r: 'Na semana, arraste a tarefa do topo (ou da bandeja 📥) para um horário: vira um bloco com a duração estimada.' },
  { g: 'Agenda', t: 'Achar horário livre e reservar foco', r: 'Calendário → Semana → menu ⋯ → “Achar horário livre” (PC). Escolha a duração e toque em “Reservar foco”.' },
  { g: 'Agenda', t: 'Apagar direto do calendário', r: 'Clique com o botão direito no evento ou na entrega (no celular, segure o dedo no Mês ou na Lista). Se o evento se repete, dá para apagar só aquele dia.' },
  { g: 'Agenda', t: 'Trocar entre ano, mês e semana', r: 'Pelos botões do topo ou, no celular, com pinça de dois dedos.' },
  { g: 'Caderno', t: 'Comandos do editor', r: 'Digite / na página: títulos, listas, tabela, banco de dados, código, desenho, áudio, imagem e mais. [[ liga a outra página.' },
  { g: 'Caderno', t: 'Página com senha', r: 'Menu ⋯ da página → “🔐 Proteger com senha”. O conteúdo fica cifrado. Sem a senha, não há como recuperar.', k: 'proteger trancar cofre privada cifrar bloquear nota' },
  { g: 'Caderno', t: 'Abrir página em outra janela ou lado a lado', r: 'Menu ⋯ → “🪟 Abrir em outra janela” ou “◫ Abrir outra página ao lado” (PC). As janelas se atualizam juntas.' },
  { g: 'Caderno', t: 'Diário', r: 'No Início, toque em “Diário”, ao lado do Recibo: todos os seus dias numa tela só, com o que a Kai escreveu, seu humor e suas anotações.' },
  { g: 'Kai', t: 'O que a Kai sabe fazer', r: 'Pergunte “o que você sabe fazer?”. Ela cria e muda tarefas, planeja o dia e a semana, faz relatórios, lembretes, fórmulas do Excel, responde sobre seus números com gráfico e muito mais.' },
  { g: 'Kai', t: 'Lembrete por hora ou por lugar', r: '“me lembra de ligar pro fornecedor às 15h”. Por lugar: salve o lugar em Ajustes → Lembretes e foco → 📍 Lugares e diga “quando chegar na empresa”.' },
  { g: 'Kai', t: 'Cérebro da Kai (responder qualquer coisa)', r: 'Kai → Configurar. No PC ela baixa o cérebro uma vez do GitHub e responde sem internet.', k: 'inteligencia modelo internet offline baixar' },
  { g: 'Kai', t: 'Roupas, temas e loja', r: 'Na tela da Kai, abra Acessórios, Guarda-roupa ou Lojinha. É tudo livre, e cada roupa traz um tema.' },
  { g: 'Kai', t: 'Truques mágicos da Kai', r: 'Diga “faz um truque” na conversa, ou abra Truques na tela dela: levitar, voar de vassoura, surfar, fazer malabares e mais. Vários usam o símbolo do tema, e cada tema esconde um secreto: segure a Kai por 2 segundos.' },
  { g: 'Foco', t: 'Cronômetro e foco em tela cheia', r: 'Abra a tarefa e toque em “Foco 25 min” (ou clique com o botão direito no cartão; no celular, segure o dedo). Na barra do cronômetro, ⛶ abre o foco em tela cheia com a Kai segurando o tempo.' },
  { g: 'Celular', t: 'Atalhos do ícone e bloco rápido', r: 'Segure o ícone do app para nova tarefa, Kai ou agenda. Na barra de cima do Android, adicione o bloco “Nova tarefa (Kai)”.' },
  { g: 'Celular', t: 'Modo uma mão e vibração', r: 'Ajustes → Aparência → Leitura e conforto: “Modo uma mão” e “Vibrar de leve”.' },
  { g: 'Celular', t: 'Compartilhar para a Kai', r: 'Em qualquer app, Compartilhar → Kairotec: texto vira tarefa; foto ou PDF vira anexo.' },
  { g: 'PC', t: 'Atalhos de teclado', r: 'Pressione ? para ver todos. Você muda cada um em Ajustes → Ajuda e app → Atalhos.', k: 'atalho teclas' },
  { g: 'PC', t: 'Widgets na área de trabalho', r: 'Ajustes → Widgets do PC: recibo, notas, mês, tarefas e progresso ficam atrás das janelas. Arraste para posicionar.' },
  { g: 'Celular', t: 'Widgets na tela inicial', r: 'No app Android, Ajustes → Widgets → Adicionar: recibo do dia, Kai, próxima entrega, mês e foco. Ou segure o dedo na tela inicial e procure Kairotec em Widgets.', k: 'celular android colocar widget impressorinha' },
  { g: 'PC', t: 'Notificação com botões', r: 'Os lembretes do Windows vêm com “Concluir” e “Adiar 1 h”.', k: 'aviso windows' },
  { g: 'Dados', t: 'Onde ficam meus dados', r: 'No aparelho (com backup diário). Ajustes → Dados → “O que está guardado onde” mostra tudo. A sincronização entre aparelhos é opcional e pode ser cifrada.', k: 'internet sincronizar nuvem dados privacidade seguranca celular computador aparelhos' },
  { g: 'Dados', t: 'Voltar um backup', r: 'Ajustes → Dados → Backups: escolha a data e toque em “Restaurar”.', k: 'restaurar recuperar antigo copia seguranca perdi dados' },
  { g: 'Dados', t: 'Importar do Excel ou Trello', r: 'Ctrl+K → “Importar planilha”. Aceita .xlsx, .csv, linhas coladas do Power BI e o JSON do Trello.', k: 'trazer passar tarefas planilha' },
  { g: 'Tarefas', t: 'Ocultar tarefas concluídas', r: 'Em Entregas, toque no olho da coluna Concluído ou use o menu ⋯. Elas somem também do mês no Calendário; nada é apagado, e o mesmo botão mostra de novo.', k: 'esconder sumir tirar prontas feitas terminadas terminei' },
  { g: 'Tarefas', t: 'Filtros salvos, etiquetas, pessoas e raias', r: 'Em Entregas, menu ⋯ ao lado do projeto: também tem ocorrência, importar planilha e imprimir.' },
  { g: 'Tarefas', t: 'Etiquetas, horas, responsável e anexos da tarefa', r: 'Ficam em “Mais opções”, na janela da tarefa. O que você preencher passa a aparecer direto quando abrir de novo.', k: 'campos sumiu etiqueta tag estimativa anexo esperando area 5w2h' },
  { g: 'Tarefas', t: 'Relatório da semana', r: 'No Início, menu ⋯: baixar em PDF, copiar ou mandar por e-mail.', k: 'relatorio gestor semanal resumo' },
  { g: 'Kai', t: 'Rotinas prontas', r: 'Na tela da Kai, aba Rotinas: rode na hora ou marque “Rodar sozinha”.', k: 'automatizar sozinha agendar' },
  { g: 'Visual', t: 'Organizar os cartões do Início', r: 'No Início, menu ⋯ → “Organizar cartões”: ordem e quais aparecem. Os gráficos (ritmo, status e burndown) ligam por ali.' },
  { g: 'Visual', t: 'Letra maior, daltonismo e menos animação', r: 'Ajustes → Aparência → Leitura e conforto: tamanho da letra por tela, cores para daltonismo e “menos animação”.', k: 'fonte tamanho aumentar cor dislexia acessibilidade' },
  { g: 'Dados', t: 'Recuperar o que foi apagado (lixeira)', r: 'Tarefas e eventos: Ajustes → Dados → Lixeira → “Restaurar”. Ficam lá por 30 dias.', k: 'recupero restauro trazer volta tarefa evento apaguei apagada sumiu excluida deletei' },
  { g: 'Busca', t: 'Ver gráficos e números das entregas', r: 'Ficam na tela **Insights**, no menu: ritmo por semana, entregas por projeto, seus dias mais produtivos e a meta do mês. No menu ⋯ da tela você escolhe os gráficos, define metas e baixa relatórios.', k: 'grafico desempenho produtividade estatistica painel kpi relatorio numeros' },
]

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const buscarAjuda = (q: string, lista = AJUDA) => {
  const ws = norm(q).split(/\s+/).filter(w => w.length > 1)
  if (!ws.length) return lista
  return lista.map(a => ({ a, n: ws.filter(w => norm(a.t + ' ' + a.r + ' ' + a.g + ' ' + (a.k ?? '')).includes(w)).length })).filter(x => x.n).sort((x, y) => y.n - x.n).map(x => x.a)
}
