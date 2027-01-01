/*
 * "O que há de novo": a cada atualização com mudanças visíveis, acrescente um bloco NO TOPO.
 * O app mostra uma vez os blocos que você ainda não viu (settings.novidadesVistas guarda o último id).
 * Os ids são datas (AAAA-MM-DD + letra), em ordem.
 */
export interface Novidade { id: string; data: string; itens: string[] }

export const NOVIDADES: Novidade[] = [
  { id: '2027-01-01a', data: '01/01/2027', itens: [
    '✨ Nova tarefa mais leve: título, projeto, prazo, prioridade, checklist e notas. O resto fica em “Mais opções”, e o que você preencher passa a aparecer direto.',
    '⚙️ Ajustes enxutos: menos texto e as opções raras recolhidas. A busca continua achando tudo.',
    '🧹 Todas as telas com menos informação repetida. Relatórios, metas e opções pouco usadas ficam no menu ⋯ de cada tela.',
  ] },
  { id: '2026-12-30i', data: '30/12/2026', itens: [
    '🤫 Cada tema esconde um truque secreto: segure a Kai por 2 segundos para descobrir. Os que você achar ficam em Truques da Kai, na tela dela.',
    '🚀 O foguete da Kai agora combina com o tema: muda a nave, a cor, o jato e o rastro. Arraste a Kai e solte para ver.',
  ] },
  { id: '2026-12-30h', data: '30/12/2026', itens: [
    '🧾 No PC, o Recibo do dia virou um widget como os outros: arraste, mude o tamanho e trave. Ele fica na área de trabalho e volta quando o app abre.',
    '🎨 Impressorinha com tema: escolha as cores, o formato do papel (nuvem, pergaminho, ingresso…) e o da impressora. Vale no app, no PC e no Android.',
  ] },
  { id: '2026-12-30g', data: '30/12/2026', itens: [
    '🧠 O cérebro grande da Kai ficou bem melhor: responde perguntas seguidas e conversas longas sem travar, conhece as telas do app e inventa bem menos.',
    '🗓️ Fale do seu jeito: “separa uma hora na segunda de manhã”, “o inventário ficou pra dia 12”, “a Rodovale me deve algo?”. Ela acha a tarefa, o dia e o horário livre, e você confirma.',
    '❓ Dúvidas de uso (“onde recupero uma tarefa?”) e termos de logística (OTIF, SLA, FEFO…) saem na hora, mesmo com o cérebro desligado.',
  ] },
  { id: '2026-12-30f', data: '30/12/2026', itens: [
    '🪷 Os detalhes do tema chegaram ao app inteiro: calendário, colunas de Entregas, janelas, cartões vazios e o item aberto do menu.',
    '🎴 Carta do dia: toque no botão do cartão colorido do Início (ou peça “carta do dia” à Kai) e ela vira um recado para hoje.',
    '💜 Marque seus temas favoritos com o coração, sorteie um com “Tema surpresa” ou deixe trocar sozinho todo dia, em Ajustes → Aparência.',
    '🗂️ Entregas no PC com mais espaço para os títulos, Início sem linhas cortadas, e “almoço meio-dia” já vira horário.',
  ] },
  { id: '2026-12-30e', data: '30/12/2026', itens: [
    '🎨 Todos os temas antigos ganharam detalhes: cada um tem um símbolo só dele, numa mandala no cartão do dia, embaixo dos títulos e no que a Kai solta.',
    '🎪 Mais 12 truques da Kai com o símbolo do tema: malabares, surfe, bolha gigante, fogos, arco-íris, caixa surpresa… Cada tema tem o seu gesto preferido.',
  ] },
  { id: '2026-12-30d', data: '30/12/2026', itens: [
    '🔮 12 temas místicos, cada um com fantasia da Kai, fundo, enfeites nas telas e música: Tarô, Cristais, Eclipse, Oráculo, Fênix, Dragão, Bosque, Zodíaco, Kitsune, Fantasminha, Alquimia e Mariposa.',
    '🪄 A Kai aprendeu 12 truques: levita, voa de vassoura, lê a bola de cristal, vira três… Diga “faz um truque” ou abra Truques na tela dela.',
    '🦋 Enfeites novos: gema na testa, borboletas de luz, arco das luas e círculo mágico, além de bichinhos, brilhos, fundos e um som de feitiço na Lojinha.',
  ] },
  { id: '2026-12-30c', data: '30/12/2026', itens: [
    '🧾 O Recibo do dia voltou a abrir na área de trabalho do PC, e está em Ajustes → Widgets → Adicionar.',
    '📱 Novo no Android: a impressorinha como widget da tela inicial. Instale o app novo e toque em Adicionar em Ajustes → Widgets.',
  ] },
  { id: '2026-12-30b', data: '30/12/2026', itens: [
    '🗣️ “Todo dia 31 fechamento” agora repete todo mês, e o app não aceita mais dia ou hora que não existe.',
    '↩️ No celular, o “Desfazer” continua na tela mesmo quando chega outro aviso.',
    '☁️ Trocar um ajuste num aparelho não volta atrás quando você mexe no outro ao mesmo tempo. Viagens de vários dias saem inteiras na agenda por link.',
  ] },
  { id: '2026-12-30a', data: '30/12/2026', itens: [
    '🌙 Depois das 21h o app não acha mais que já é amanhã: atrasadas, resumo do dia e widgets seguem o seu horário.',
    '↩️ “Desfazer” volta só o que você apagou, sem mexer no que fez depois. E o que sai da lixeira não some mais na sincronização.',
    '📅 Evento de todo mês no dia 29, 30 ou 31 cai no último dia dos meses mais curtos.',
    '📱 Entregas mais leve com muitas tarefas, e botões de concluir e foco mais fáceis de tocar.',
  ] },
  { id: '2026-12-28e', data: '28/12/2026', itens: [
    '🙈 Ocultar tarefas concluídas: em Entregas, toque no olho da coluna Concluído (ou no menu ⋯). Vale também na Tabela, na Linha, nos Projetos e no mês do Calendário, e o app lembra a escolha.',
  ] },
  { id: '2026-12-28d', data: '28/12/2026', itens: [
    '🖥️ Revisão de todas as telas do PC: os avisos não ficam mais por cima das janelas, o menu lateral não cobre a borda do conteúdo e o Início mostra as linhas inteiras.',
    '🗓️ No Calendário, o botão de arrastar tarefas foi para o topo, ao lado de Mês e Semana, e não tampa mais os dias.',
  ] },
  { id: '2026-12-28c', data: '28/12/2026', itens: [
    '🔔 Avisos com visual novo: um cartão no canto da tela, com título, ícone e botão de fechar, no lugar da faixa que cobria a tela de lado a lado. Com o mouse em cima, o aviso espera você terminar de ler.',
  ] },
  { id: '2026-12-28b', data: '28/12/2026', itens: [
    '🗑 No Calendário, clique com o botão direito num evento ou entrega para apagar, editar ou duplicar, também no Mês e na Lista. No celular, segure o dedo no item.',
    '🗓️ Evento que se repete: escolha apagar só aquele dia ou todos. Se errar, toque em “Desfazer”.',
  ] },
  { id: '2026-12-28a', data: '28/12/2026', itens: [
    '🖥️ Telas do PC arrumadas: as janelas de evento e tarefa cabem inteiras, com o título e o Salvar sempre à vista, e nenhuma página rola inteira.',
    '📊 Entregas → Linha rola só por dentro do cartão, sem empurrar o menu. Bem-estar ganhou duas colunas.',
  ] },
  { id: '2026-12-24j', data: '24/12/2026', itens: [
    '📔 O Diário ganhou uma tela só dele: toque em “Diário” no Início, ao lado do Recibo. Tem o calendário do mês, o que a Kai escreveu, seu humor e suas anotações.',
    '🗂️ Acabaram as várias páginas de diário no caderno. O texto das antigas já está na tela nova, e as páginas foram para a lixeira de Notas.',
  ] },
  { id: '2026-12-24i', data: '24/12/2026', itens: [
    '🧹 App mais simples, sem perder nada: Rotinas agora é uma aba da Kai, e Widgets fica em Ajustes.',
    '🏡 Início mais curto: projetos e risco num cartão só, páginas e última tarefa em “Continuar de onde parei”. Os gráficos voltam em “Organizar cartões”.',
    '⋯ Em Entregas, Calendário e Notas, as funções menos usadas ficam no menu ⋯ (filtros salvos, imprimir, importar, modelos…).',
    '⚙️ Ajustes com 8 seções no lugar de 11 e sem opções repetidas. Não achou algo? Use a busca lá em cima.',
  ] },
  { id: '2026-12-24h', data: '24/12/2026', itens: [
    '🎨 Trocou de tema, a Kai troca junto: a roupa de gato (ou outra) não fica mais presa em todos os temas. Para usar outra roupa, escolha no guarda-roupa depois do tema.',
  ] },
  { id: '2026-12-24g', data: '24/12/2026', itens: [
    '🎵 Cada tema tem a sua própria música da dancinha: samba no Brasil, valsa no Jardim, videogame no Arcade… Troque o tema e dê dois cliques na Kai.',
  ] },
  { id: '2026-12-24f', data: '24/12/2026', itens: [
    '✨ Visual mais limpo: Ajustes, menus, botões e avisos agora usam ícones de linha no lugar dos emojis. Os ícones que você escolheu para páginas e projetos continuam iguais.',
  ] },
  { id: '2026-12-24e', data: '24/12/2026', itens: [
    '🎨 Temas alinhados em Ajustes, cada um com a Kai do próprio tema. A fantasia escolhida não briga mais com o enfeite do tema.',
  ] },
  { id: '2026-12-24d', data: '24/12/2026', itens: [
    '🛍️ Lojinha da Kai toda livre: bichinhos, brilhos, sons, comemorações e fundos sem preço, inclusive os que só chegariam em 2027.',
    '🎀 Todos os acessórios da Kai podem ser usados em qualquer nível.',
    '📂 Acessórios, guarda-roupa e lojinha agora abrem e fecham, e o app lembra como você deixou.',
  ] },
  { id: '2026-12-24c', data: '24/12/2026', itens: [
    '🎀 Dá para tirar e colocar cada acessório da Kai (lacinho, cachecol, óculos, coroa…): na tela da Kai, toque no acessório na lista de níveis.',
  ] },
  { id: '2026-12-24b', data: '24/12/2026', itens: [
    '📱 Celular mais leve: a Kai e os efeitos param de gastar processador quando nada está acontecendo.',
    '👉 Em Entregas, arrastar para o lado passa as colunas (A fazer, Em andamento, Concluído…), sem pular para outra aba. Para adiar, segure o cartão.',
    '💬 Conversa com a Kai do tamanho da tela no celular: só as mensagens rolam e a caixa de escrever fica sempre à vista.',
    '📐 Páginas do caderno e Bem-estar cabem na tela, sem espaço sobrando no fim e sem a tela balançar.',
  ] },
  { id: '2026-12-24a', data: '24/12/2026', itens: [
    '🎭 20 fantasias novas para a Kai: pirata, sereia, fada, ninja, dinossauro, sapinho, unicórnio, panda e mais. Todas liberadas no guarda-roupa.',
    '🎨 20 temas novos, um para cada fantasia (Ajustes → Tema → Fantasias da Kai).',
    '⭐ A Kai agora vai até o nível 16, com um acessório novo em cada nível: asinhas de luz, varinha mágica, anel de planeta, aura dourada…',
    '🌙 Os temas Noite, Grafite, Papel, Floresta e Areia não voltam mais sozinhos para o Café quando o app reabre.',
  ] },
  { id: '2026-12-23h', data: '23/12/2026', itens: [
    '🗓️ Agenda: mini mês ao lado da semana, criar evento arrastando no espaço vazio, copiar e colar eventos (clique direito) e busca por nome.',
    '📊 Caderno: colar do Excel vira tabela de verdade, imagem muda de tamanho com a pinça no celular, alça de arrastar maior, 🔒 cadeado visível no topo e comparação de versões com “só o que mudou”.',
    '🏠 Início: saudação com a frase do dia e o tempo, cartão “Continuar de onde parei” e tamanho de cada cartão (pequeno, médio, grande).',
    '⚙️ Ajustes: busca, explicação curta nas opções e ♻️ restaurar só uma parte de um backup (só as notas, só as tarefas…).',
    '♿ Fonte para dislexia, tudo respeitando o “menos movimento” do sistema e avisos lidos pelo leitor de tela.',
    '📴 Sem internet, o aviso mostra quantas mudanças esperam para ir aos outros aparelhos; ♻️ se o app fechar no meio da edição, ele oferece recuperar o texto.',
    '⏱️ O diagnóstico mostra quanto Notas e Entregas demoram para abrir, e a lista de entregas ficou mais leve.',
  ] },
  { id: '2026-12-23g', data: '23/12/2026', itens: [
    '🗣️ A Kai entende frases soltas: “tira aquela reunião”, “muda para 10h”, “cancela a daily de amanhã”, e lembra da conversa (“e a outra?”).',
    '↩ Desfazer direto na resposta da Kai, sugestões embaixo da caixa que mudam com a hora e respostas em tabela quando a lista é grande.',
    '✉️ “Escreve a cobrança do relatório”: a Kai monta o texto para copiar. 🕘 “Qual a melhor hora para o inventário?”: ela acha o espaço e reserva.',
    '🗓️ O plano da semana explica os conflitos (“quarta tem 9h de reunião…”), 💬 a Kai explica os gráficos dos Insights numa frase.',
    '🎭 Personalidade da Kai (animada, calma ou direta), 🎙️ “Ei, Kai” com o app aberto e ⚡ cérebro local sempre carregado no PC parado.',
    '☕ Kai tomando café de manhã, 🌙 dormindo à noite, 🎉 festejando a sexta, e a carinha muda com o que você escreve.',
    '✅ “Concluída · Desfazer” no aviso, lista ordenada do seu jeito e agrupada por dia, notas da tarefa com negrito e lista, barra de progresso do checklist e prazo com hora.',
  ] },
  { id: '2026-12-23f', data: '23/12/2026', itens: [
    '📥 Caixa de entrada nas Entregas (o que entrou sem projeto e sem prazo) e 🔁 revisão da semana guiada com as 3 da semana.',
    '🌱 Áreas da vida nos projetos (Trabalho, Pessoal, Saúde, Estudos) e 🎯 foco num projeto só por algumas horas.',
    '👥 Pessoas e follow-up: o que está com cada um, o que você espera de quem, texto de cobrança e página de 1:1.',
    '📋 Listas simples (filmes, livros, cursos com progresso), checklists prontos e 🏔️ metas de longo prazo ligadas às do trimestre.',
    '⏱️ Registrar horas à mão, relatório de horas por projeto/cliente em Excel e pomodoro com ciclos do seu jeito.',
    '⚠️ Registro de ocorrências com tarefa de ação, 🧩 5W2H na tarefa, ciclo PDCA, 🐟 diagrama de Ishikawa e 🚚 KPIs de logística com semáforo.',
    '🗣️ A ata de reunião já cria as tarefas com o responsável (“@Ana”, “Carlos: …”).',
    '🧠 Cartões de estudo das suas notas com repetição espaçada e 🖍️ destaques de leitura.',
    '🔗 Agenda como link .ics para assinar, exportar para Obsidian, importar/exportar Todoist e TickTick, e aviso por webhook ao concluir.',
  ] },
  { id: '2026-12-23e', data: '23/12/2026', itens: [
    '☁️ Com a sincronização ligada, uma cópia por dia vai para o GitHub (cifrada com sua senha), com 14 dias de versões para voltar.',
    '🩺 O app confere e conserta sozinho itens quebrados; em Ajustes → Dados tem “Verificar dados” e “Liberar espaço”.',
    '📦 Exportar um projeto sozinho num arquivo e importar de volta (para mandar a alguém).',
    '👀 Modo convidado: mostra o app com dados de exemplo, sem os seus.',
    '🖼️ Agenda da semana como imagem para mandar no WhatsApp ou Teams.',
    '⚡ Trocas de tela mais suaves no celular e o tempo de abertura aparece em “O que está guardado onde”.',
  ] },
  { id: '2026-12-23d', data: '23/12/2026', itens: [
    '💛 Diário da Kai: todo mês ela escreve sobre seus dias numa página da pasta Diário (dá para desligar em Ajustes).',
    '☂️ A Kai reage ao clima: guarda-chuva quando vai chover, óculos no calor, cachecol no frio.',
    '✂️ “Quebrar em passos” nas tarefas grandes, aviso de dia cheio e perguntas rápidas com botão.',
    '🎤 Fale em sequência: “cria tarefa X, prazo sexta, projeto Y, prioridade alta”.',
    '📊 Insights: escolha os gráficos, foco por hora, Excel do mês e “Meu ano” em números.',
    '🌙 Fim de expediente, 🧘 respiração de 1 minuto, ✍️ escrever à mão, modelos 5W2H/A3/Ishikawa.',
    '🛍️ Loja com fundos novos (chuva, vagalumes, confete) e um item novo por mês; conquistas novas.',
    '🎨 Compartilhe seu tema por link, escolha a voz da Kai, cantos retos e ícones coloridos.',
  ] },
  { id: '2026-12-23c', data: '23/12/2026', itens: [
    '🔁 Repetições novas: a cada N semanas, todo 5º dia útil, todo ano, e “só este dia não” num evento que se repete.',
    '📋 Modelos de tarefa com checklist, sugestão de estimativa pelas parecidas, campo “Esperando por” com lembrete para cobrar.',
    '🏷️ Etiquetas em grupos (cliente:VW), filtro por etiqueta no quadro e fases dentro do projeto, com relatório para imprimir.',
    '🎨 Tipos de evento com cor (reunião, foco, pessoal…), visão de 3 dias no celular e hábitos na linha do dia.',
    '🔎 Ctrl+F / Ctrl+H: buscar e trocar texto dentro da página.',
    '❝ Citar um bloco de outra página (fica atualizado sozinho), respostas nos comentários, importar Word e PDF e índice automático de pasta.',
  ] },
  { id: '2026-12-23b', data: '23/12/2026', itens: [
    '✋ Celular: segure uma tarefa no quadro e arraste até outra coluna (vibra ao soltar).',
    '➕ O “+” de baixo abre um leque: tarefa, evento, nota ou foto.',
    '📅 Dois toques num dia do calendário criam um evento ali.',
    '📖 Modo leitura nas notas (⋯ → Modo leitura) e texto que acompanha o tamanho de fonte do celular.',
    '🌇 Tema automático pelo pôr do sol, e a barra de baixo some quando você rola.',
    '📱 Widgets novos: Kai animada, calendário do mês, cronômetro de foco e 🎤 para falar uma tarefa.',
    '🖼️ Várias fotos compartilhadas de uma vez viram uma nota; backup também numa pasta do celular.',
    '📍 Lembrete por lugar com o app fechado (localização “Permitir o tempo todo”).',
    '⚡ PC: Ctrl+Alt+T abre uma tarefa rápida por cima de qualquer programa; busca no meio da barra de título.',
    '🗂️ PC: abas dentro do app (Ctrl+T, Ctrl+W, Ctrl+Tab) e arrastar arquivos do Explorer para o quadro.',
    '📌 Página em outra janela pode ficar sempre por cima e lembra o tamanho; 🖨️ imprimir a lista ou a semana; teclas de mídia no foco.',
  ] },
  { id: '2026-12-23a', data: '23/12/2026', itens: [
    '❓ Central de ajuda: Ctrl+K → “Ajuda” ou pergunte à Kai “como faço…”.',
    '🔀 Quando celular e PC mexem na mesma coisa, você escolhe qual versão fica.',
    '🪟 Página do caderno em outra janela ou duas lado a lado (PC), sempre sincronizadas.',
    '🔐 Página com senha, com o conteúdo cifrado.',
    '⇅ Organize os cartões do Início: ordem e quais aparecem.',
    '⛶ Foco em tela cheia com a Kai segurando o cronômetro.',
    '📍 Lembrete ao chegar num lugar salvo (“quando chegar na empresa”).',
    '🔔 Notificação do Windows com Concluir e Adiar. No Android, bloco “Nova tarefa” na barra de cima.',
    '📥 Importe quadros do Trello. 📊 Painel em PowerPoint. 🎮 Minijogo nas pausas.',
    '📱 Celular: busca em tela cheia, pinça no calendário, modo uma mão e barra de formatação nas notas.',
    '🗂️ Subtarefas, comentários, histórico, OKRs, raias, linha do tempo e tabela nas Entregas.',
  ] },
  { id: '2026-12-18a', data: '18/12/2026', itens: [
    '✨ Selecione um texto em qualquer tela: a Kai resume, melhora ou vira tarefa.',
    '📝 Cole uma ata na conversa ("ata: …") e a Kai cria as tarefas com prazo.',
    '📸 No PC, Ctrl+Alt+S tira um print da tela e salva como nota.',
    '📱 No celular, compartilhe uma foto ou PDF com o Kairotec e a Kai lê para você.',
    '🎉 Feriados no calendário, ⭐ estrela e 👤 responsável nas tarefas, limite de "em andamento" no quadro.',
    '🗂️ Arquive projetos antigos; modelos novos de projeto (auditoria, implantação, kaizen) e de página (1:1, relatório, checklist).',
    '🌐 Compartilhe uma página do caderno por link (só leitura) e exporte para Word.',
    '⇆ Compare versões de uma página lado a lado.',
    '📊 Insights com 7 dias, meta do mês e mapa de calor de dia × hora.',
    '🙈 Ctrl+Shift+H: modo apresentação, borra seus dados para compartilhar a tela.',
    '⏱️ Widgets novos: foco e próximas reuniões. 💧 A Kai lembra de água e alongar (opcional).',
    '☁️ Sincronização quase ao vivo e aviso quando fica sem internet.',
  ] },
  { id: '2026-12-16b', data: '16/12/2026', itens: [
    '🔄 Sincronização mais esperta: se você mexer na mesma tarefa no PC e no celular, fica a edição mais recente.',
    '🔎 Ctrl+K com filtros: @projeto, #etiqueta, prazo:semana, prazo:atrasada, status:aberta, prio:alta.',
    '📎 Anexos nas tarefas: arquivo, print (Ctrl+V) ou arrastar.',
    '⭐ Seus próprios modelos de página e de projeto ("Salvar como modelo").',
    '🔗 Compartilhe o andamento de um projeto por link, só leitura.',
    '⚡ No Android, as rotinas agendadas avisam mesmo com o app fechado.',
    '🔒 No app de PC, tokens e chaves ficam no cofre do Windows.',
    '🩺 Ajustes → Diagnóstico mostra os erros para você me mandar.',
  ] },
  { id: '2026-12-16a', data: '16/12/2026', itens: [
    '🖥️ A Kai pode usar um servidor local (Ollama com Gemma) em vez da nuvem.',
  ] },
]

/** Blocos ainda não vistos (do mais novo para o mais antigo). */
export function naoVistas(vista?: string): Novidade[] {
  return vista ? NOVIDADES.filter(n => n.id > vista) : NOVIDADES.slice(0, 1)
}
