# Arquitetura do Kairotec

O Kairotec é um app só de front-end: não tem servidor próprio. Tudo roda no aparelho, e as cópias externas (Gist, OneDrive, Excel) são opcionais.

## Como os dados andam

```
tela (views/, components/)
  │  ações: upsertTask, upsertNote, setSettings…
  ▼
store (src/lib/store.tsx)
  │  mut(): aplica a mudança, carimba editadoEm nos itens que mudaram (carimbo.ts) e guarda o passo para Ctrl+Z
  ├─► persist.ts   grava no aparelho (no máximo a cada 300 ms; na hora ao sair)
  │                 IndexedDB = cópia principal · localStorage = cópia rápida enquanto couber · backup diário (7)
  ├─► cloudsync.ts  1,2 s depois: confere o Gist, junta com o que outro aparelho mandou (mergeData) e envia
  │                 ao abrir, ao voltar e a cada 2 min: busca o Gist e junta
  └─► sync.ts       arquivo .json no OneDrive e planilha .xlsx (File System Access, Edge/Chrome)
```

### Junção entre aparelhos (`mergeData`)

- Itens novos dos dois lados entram.
- O que foi apagado num aparelho (lista `apagados`) some nos dois.
- Mesmo item mudado nos dois: vale o `editadoEm` (tarefas, eventos, projetos, gastos, metas, indicadores) ou o `updatedAt` (notas) mais recente. Item antigo sem carimbo: vale o local.
- Hábitos somam os dias; lembretes ficam feitos se foram feitos em qualquer lado.

## Onde fica cada coisa

| Arquivo | Papel |
| --- | --- |
| `src/lib/types.ts` | formato dos dados (`Data`, `Task`, `CalEvent`, `Note`, `Settings`…) |
| `src/lib/store.tsx` | estado do app, ações, desfazer, gravação e sincronização |
| `src/lib/persist.ts` | IndexedDB + localStorage, aviso de espaço |
| `src/lib/cloudsync.ts` | sincronização por Gist, criptografia opcional (AES-GCM), código de pareamento |
| `src/lib/carimbo.ts` | `editadoEm` por item e regra "mais recente vence" |
| `src/lib/segredo.ts` | tokens e chaves; no app de PC, cifrados com o cofre do Windows |
| `src/lib/diag.ts` | registro de erros (Ajustes → Ajuda e app → Diagnóstico) |
| `src/lib/busca.ts` | filtros da busca (`Ctrl+K`) |
| `src/lib/anexos.ts` | arquivos das tarefas no IndexedDB |
| `src/lib/llm.ts` | "cérebro grande" da Kai: WebLLM no aparelho ou servidor local por URL (Ollama) |
| `src/lib/cerebroRota.ts` | quem responde: as regras, o próprio app (ajuda, termos, ação pronta) ou o cérebro grande |
| `src/lib/cerebroContexto.ts` | o que o cérebro recebe em cada pergunta: só o que tem a ver, com as contas já feitas |
| `src/lib/cerebroAcoes.ts` | pedidos de ação: o app acha a tarefa, o dia e a hora; o modelo só completa um formulário |
| `src/lib/rotinas.ts` | rotinas e agendamento |
| `src/lib/novidades.ts` | "O que há de novo": acrescente um bloco no topo a cada versão |
| `src/components/Dialogo.tsx` | `confirmar`, `perguntar`, `avisar` (no lugar de confirm/prompt/alert) |
| `electron/` | app de PC: protocolo `app://`, bandeja, Outlook local, cofre do Windows, atualização |
| `public/sw.js` | modo offline (precache + cache dos arquivos com hash) |

## Publicação

Push na `main` → CI (tipos, lint sem avisos, testes, build, testes de tela) → GitHub Pages, `.exe` (Releases, atualização automática) e APK (abre o Pages; assinado com a chave dos secrets).

## Regras da casa

- Textos do app em português, curtos e no tom da Kai.
- Nada de `alert`/`confirm`/`prompt`: use `Dialogo.tsx`.
- Erro que o usuário não vê: `logErro('onde', e)`.
- Mudou algo visível? Acrescente em `src/lib/novidades.ts`.
- Antes de subir: `npm run check` e `npm run e2e`.
