# Kairotec — próximos passos

## 1. Assistente com IA (Kai)

**Objetivo:** conversar com seus dados ("como está o projeto BI?", "reorganiza minha semana", "resume minhas notas de hoje") e deixar a IA *propor* mudanças que você aprova com um clique, como as Rotinas já fazem.

**Como funciona tecnicamente**
1. **Onde o modelo roda:** no próprio aparelho (WebLLM) ou num servidor local que você escolhe por URL (Ollama, LM Studio ou outro compatível com a API do OpenAI; padrão `http://localhost:11434` com Gemma). A chave, se houver, fica só no seu navegador.
2. **Ferramentas (tool use):** o app expõe para o modelo funções como `listar_tarefas`, `criar_tarefa`, `mover_prazo`, `criar_evento`, `buscar_notas`, `resumo_metricas`. O modelo decide quais chamar; o app executa e mostra uma prévia antes de gravar.
3. **Agentes agendados:** as Rotinas viram agentes de verdade — ex.: toda segunda 8h gera o relatório semanal; toda sexta revisa prazos e sugere replanejamento.
4. **Contexto da Volks/Knightec:** uma nota "Contexto" (seus projetos, siglas, KPIs de logística como OTIF, lead time) é enviada junto para respostas mais certeiras.

**Cuidados**
- Dados da empresa: confirmar com a Knightec/Volks se pode enviar conteúdo para uma API externa. Alternativa: modo "só métricas" (envia números, não textos).
- Custo baixo: o modelo menor responde o dia a dia; o maior só para planejamento.

**Etapas**
- [x] Painel "Assistente" (Kai) com chat e prévia das ações
- [x] Ferramentas de leitura e de escrita com confirmação (a Kai propõe, você aplica)
- [x] IA no aparelho (WebLLM) ou em servidor local por URL (Ollama/Gemma) e modo Copilot; RAG nas notas
- [x] Rotinas agendadas (Rotinas → Rodar sozinha: dia e horário)
- [ ] Confirmar com a empresa o que pode ir para IA na nuvem; modo "só métricas" como padrão no PC da empresa

## 2. Integrações
- [x] Importar calendário do Outlook (.ics)
- [x] Importar planilhas existentes (.xlsx) como tarefas
- [ ] Validar a conexão direta com o Microsoft Graph no ambiente da empresa (depende da TI)

## 3. Produto
- [x] App instalável (PWA): ícone no celular e no PC, funciona offline
- [x] Tarefas recorrentes e subtarefas (checklist)
- [x] Caderno estilo Notion (páginas, capas, blocos, modelos)
- [x] Temas fofos com desenhos
- [x] Bancos de dados (tabela, quadro, galeria, lista)
- [x] Lixeira, imagens, barra de formatação, mover/duplicar/exportar páginas
- [x] Colunas lado a lado e bancos de dados dentro de uma página (inline): `/colunas` e `/banco`
- [x] Editor de tema próprio (Ajustes → Tema → Meu tema)
- [x] Anexos em tarefas (arquivo, print, arrastar), guardados no aparelho
- [x] Modelos de página e de projeto feitos por você
- [x] Busca com filtros no `Ctrl+K`
- [x] Projeto compartilhado só leitura por link
- [x] "O que há de novo" ao atualizar; tour com as novidades
- [x] Android: rotinas agendadas viram notificação do sistema; tela de "sem internet" na primeira abertura

## 4. Qualidade e segurança
- [x] CI no GitHub roda tipos, lint, testes e build a cada push (`npm run check` localmente)
- [x] APK assinado com chave de release em secret (não fica no repositório)
- [x] Dados no IndexedDB com aviso de espaço e backup diário
- [x] Pacote principal menor; IA, Excel, PDF e OCR carregam sob demanda; atualização só baixa o que mudou
- [x] Electron 45
- [x] Testes de tela (Playwright) no CI, no PC e no celular (`npm run e2e`)
- [x] Lint sem avisos (`--max-warnings 0`); `more`/`extras` divididos por assunto
- [x] `sharp` e `semver` corrigidos por `overrides` no package.json
- [x] Sincronização item a item (`editadoEm`) e envio que junta antes de mandar
- [x] Tokens e chaves no cofre do Windows (app de PC)
- [x] Política de segurança de conteúdo (CSP); janelas do app no lugar de alert/confirm/prompt
- [x] Registro de erros (Ajustes → Diagnóstico); Dependabot
- [x] Acessibilidade: teclado, nomes de botões, contraste; axe nas telas e em 16 temas no CI
- [x] Gravação no aparelho agrupada (no máximo a cada 300 ms)
- [ ] Dividir o resto do `App.tsx` (a busca já saiu para `components/Palette.tsx`)
- [ ] No navegador, tokens continuam em texto no localStorage (sem cofre do sistema); proteger exigiria pedir uma senha a cada abertura
- [ ] Vulnerabilidades restantes só existem em código Node que não vai para o app (exceljs usa o próprio pacote de navegador; onnxruntime-node não é usado)
