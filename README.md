# Kairotec

> *kairós* (o momento certo) + *tec*. Planner pessoal que roda localmente: agenda estilo Outlook, caderno estilo Obsidian/Notion, quadro de entregas estilo ClickUp e uma planilha Excel sempre atualizada.

## Rodar

```bash
npm install
npm run dev        # abre em http://localhost:5173
# ou, versão otimizada:
npm run build && npm run preview
```

Use **Microsoft Edge** ou **Google Chrome** (necessário para gravar direto em arquivos).

## O que tem

| Aba | O que faz |
| --- | --- |
| **Início** | KPIs (ativas, % no prazo, atrasadas, em risco), entregas por semana, status, burndown de 14 dias, carga da semana, progresso por projeto |
| **Calendário** | Visão Mês (estilo planilha) ou Semana (horários, estilo Outlook). Mês: calendário mensal com cara de planilha. Arraste entregas/eventos entre dias, duplo clique cria evento, exporta `.xlsx` |
| **Agenda** | Semana por horário (estilo Outlook), linha do "agora", clique para criar, arraste para mover |
| **Entregas** | Quadro (A fazer → Em andamento → Revisão → Concluído) e visão em lista, filtros por projeto |
| **Notas** | Caderno estilo Notion: páginas aninhadas, ícones e capas fofas, editor em blocos (**/**) com títulos, listas, tarefas, alternâncias, destaques, código, imagens e links entre páginas; barra de formatação; **bancos de dados** com visões Tabela, Quadro, Galeria e Lista (propriedades de texto, número, seleção, data e caixa); modelos; favoritos; lixeira; duplicar, mover e exportar .md |
| **Rotinas** | Assistentes locais: *Vigia de prazos*, *Planejador de foco* (cria blocos na agenda), *Relatório semanal* (status report pronto pro gestor), *Faxina* |
| **Ajustes** | 67 temas em pastas (clássicos, claros, escuros, místicos, roupas e fantasias da Kai, alto contraste), todos com desenhos de fundo, projetos, nuvem, Excel, backup |

**Criação rápida:** botão **+ Novo** (ou tecla `N`). Escreva natural: *"Reunião com fornecedor amanhã 14h #bi"*, *"Entregar dashboard sexta !alta ~4h"*, *"nota: ideias de estoque"* — o app entende data, horário, `#projeto`, `!prioridade` e `~horas`.

Atalhos: `Ctrl+K` paleta de comandos · `Alt+1…0` trocar de aba · `N` nova tarefa · `?` lista todos.

## Mais

- **Tarefas recorrentes** (todo dia / semana / mês — também por texto: *"Daily toda segunda"*) e **checklist** dentro da tarefa
- **Desfazer** ao excluir · **boas-vindas** na primeira vez
- **Celular:** deslize a tarefa → conclui, ← adia 1 dia; calendário com pontinhos; semana em lista
- **Outlook:** Ajustes → Conexões e calendário → importar `.ics`
- **Anexos** nas tarefas: arquivo, print (`Ctrl+V`) ou arrastar. O arquivo fica no aparelho; a tarefa guarda só a ficha.
- **Seus modelos:** "Salvar como modelo" numa página ou num projeto; aparecem junto com os modelos prontos.
- **Projeto compartilhado (só leitura):** no projeto, *Compartilhar andamento* gera um link com entregas, status, prazos e marcos (precisa da sincronização ligada).
- **Busca com filtros** (`Ctrl+K`): `@projeto`, `#etiqueta`, `tipo:tarefa|evento|pagina|acao`, `status:aberta|fazendo|revisao|feita`, `prio:alta`, `prazo:hoje|semana|atrasada|sem`.
- **Diagnóstico:** Ajustes → Ajuda e app → Diagnóstico mostra os erros guardados no aparelho, com botão para copiar.
- **Lembretes:** notificação 10 min antes dos eventos e resumo das entregas do dia

## Assistente (IA grátis)

- **No aparelho:** em Assistente → Cérebro grande → *No aparelho*, escolha um modelo (Qwen, Llama, Gemma…) e baixe uma vez. Depois funciona sem internet.
- **Servidor local:** instale o [Ollama](https://ollama.com), rode `ollama pull gemma3:4b` e escolha *Servidor local* (endereço padrão `http://localhost:11434`). Serve qualquer servidor compatível com a API do OpenAI (LM Studio etc.). Pelo navegador ou celular, inicie o Ollama com `OLLAMA_ORIGINS=*`.
- **Copilot da empresa:** o Kairotec monta a pergunta com o contexto; você cola no Copilot e cola a resposta de volta.
- Atalhos: planejar a semana, o que está em risco, quebrar entrega em passos, notas → tarefas, status para o gestor. A IA só **propõe** — você marca o que aplicar (e Ctrl+Z desfaz).

## Atalhos

`Ctrl+K` busca · `N` nova tarefa · `Ctrl+Z` / `Ctrl+Y` desfazer/refazer · `Alt+1…0` telas · no quadro: `Tab` seleciona, `← →` muda de coluna, `Espaço` conclui, `Enter` abre, `F` foco, `Delete` exclui · no .exe: `Ctrl+Alt+K` de qualquer lugar.

## Conexões (Ajustes)

- **Outlook (app .exe):** lê a agenda do Outlook instalado no Windows — sem senha, sem TI. Liga “Sincronizar sozinho” e as reuniões entram a cada 15 min. Para o *novo Outlook*/web: assine o link ICS publicado.
- **Celular:** com a sincronização ligada, **Gerar código** mostra um QR. Aponte a câmera do celular → o Kairotec abre já com seus dados.
- **Notion:** importe o .zip exportado (*Markdown & CSV*) ou, no .exe, conecte com um token de integração para trazer páginas e bancos de dados.
- **App de desktop:** abrir com o Windows, esconder na bandeja, atalho **Ctrl+Alt+K** de qualquer lugar.

## Sincronizar PC e celular

Ajustes → **Sincronizar e nuvem**: crie um token do GitHub só com permissão *gist* e cole em cada aparelho. Os dados ficam num Gist secreto da sua conta; o app envia ao salvar e busca ao abrir/voltar, juntando mudanças feitas em aparelhos diferentes. Antes de enviar, ele confere se outro aparelho mandou algo e junta as duas versões. Se a mesma tarefa, evento ou projeto mudou nos dois, vale a edição mais recente (cada item guarda `editadoEm`). No app de PC, o token e as senhas ficam no cofre do Windows.

## Insights e foco

- **▶ Foco** (pomodoro 25 min) em qualquer tarefa: o tempo vai para a tarefa.
- **Insights**: entregas, % no prazo, lead time, horas de foco e de reunião, por projeto e por semana, estimado × real, dias mais produtivos.

## Celular (Android)

Baixe o **Kairotec.apk** em Releases → *Kairotec para Android* (`.github/workflows/android.yml`). O APK é assinado com uma chave de release guardada nos secrets do GitHub (`ANDROID_KEYSTORE_BASE64` e `ANDROID_KEYSTORE_PASSWORD`), nunca no repositório. Guarde uma cópia da chave: sem ela não dá para publicar atualizações que instalem por cima. O app abre a versão publicada, então se atualiza sozinho. Se for aberto sem internet na primeira vez, mostra uma tela pedindo conexão (depois funciona offline). Rotinas agendadas viram notificações do Android, que chegam com o app fechado. Alternativa sem instalar: abra o link do GitHub Pages no Chrome → ⋮ → *Adicionar à tela inicial*.

## Programa para Windows (.exe)

A cada atualização na `main`, o GitHub gera o instalador **Kairotec-Setup.exe** e publica em **Releases** (`.github/workflows/desktop.yml`). Instale uma vez; o app se atualiza sozinho e avisa **"Reiniciar e atualizar"**. Para testar localmente: `npm run desktop`.

> Como o instalador não tem assinatura digital paga, o Windows pode mostrar "O Windows protegeu o computador" → clique em **Mais informações → Executar assim mesmo**.

## Atualizações automáticas (como na App Store)

A cada mudança na branch `main`, o GitHub testa e publica o app no **GitHub Pages** (`.github/workflows/deploy.yml`). O app instalado verifica sozinho se há versão nova (ao abrir, ao voltar para ele e a cada 30 min) e mostra **"Nova versão ✨ · Atualizar"**. Não precisa desinstalar; seus dados ficam no aparelho.

Para ligar (uma vez): no GitHub, **Settings → Pages → Source: GitHub Actions**.

## Instalar como app

No Edge/Chrome do PC: ícone de instalar na barra de endereço. No celular: menu → *Adicionar à tela inicial*. Abre em janela própria e funciona sem internet.

## Nuvem e Excel (arquivo único)

Em **Ajustes → Sincronizar e nuvem → OneDrive e Excel**:

1. **Arquivo de dados (.json)** — crie dentro de uma pasta do OneDrive/SharePoint. Cada alteração é gravada nele; o OneDrive sincroniza. Em outro PC, use *Abrir existente* para carregar.
2. **Planilha Excel (.xlsx)** — escolha um arquivo uma vez; a partir daí o app reescreve essa planilha a cada mudança com as abas *Resumo*, *Planner* (3 meses, formatado como calendário), *Tarefas*, *Agenda* e *Notas*.

> Se a planilha estiver aberta no Excel, o Windows bloqueia a gravação — o app avisa e atualiza na próxima alteração.

Os dados ficam no aparelho: cópia principal no IndexedDB e cópia rápida no localStorage enquanto couber. Se o espaço do navegador encher, o app avisa e continua salvando no IndexedDB. Há backup automático diário (7 cópias) em Ajustes.

## Testes

```bash
npm run check   # tipos + lint + testes + build (o mesmo que o CI roda)
npm run e2e     # testes de tela (Playwright) no app compilado, incluindo acessibilidade (axe) em todos os temas
```

Como as partes se encaixam: [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

Próximos passos e plano da IA: veja [ROADMAP.md](ROADMAP.md).

## Estrutura

```
src/
  lib/        tipos, store (estado + autosave), persist (IndexedDB), cloudsync (Gist), carimbo, segredo, excel, métricas, datas
  components/ ui, janelas (Dialogo), busca (Palette), editores de tarefa/evento, anexos, mascote Kai
  views/      Início, Calendário, Entregas, Notas, Kai, Ideias, Bem-estar, Insights, Rotinas, Ajustes
e2e/          testes de tela (Playwright) e de acessibilidade
electron/     app de PC (.exe)
```

Visual limpo com Figtree. Mobile first (barra de navegação inferior no celular); no PC a tela é fixa e só as listas rolam.

Stack: React + TypeScript + Vite, Framer Motion, BlockNote (editor), ExcelJS, WebLLM/transformers.js (IA no aparelho), Electron (PC) e Capacitor (Android). Sem servidor. Bibliotecas pesadas (Excel, PDF, OCR, IA) só são baixadas quando usadas.
