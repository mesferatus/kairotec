/* Termos de logística, compras e gestão. O modelo pequeno troca as definições (FIFO × FEFO, por exemplo), então a certa já vem do app. */
export const GLOSSARIO: { t: string; k: RegExp; d: string }[] = [
  { t: 'Cross docking', k: /\bcross ?-?dock\w*/, d: 'a mercadoria chega, é separada e segue direto para a expedição, sem ficar armazenada (ou ficando poucas horas). Reduz estoque e manuseio, mas pede recebimento e saída bem sincronizados.' },
  { t: 'FIFO (PEPS)', k: /\b(fifo|peps)\b/, d: 'primeiro que entra, primeiro que sai. A ordem é a data de entrada no estoque.' },
  { t: 'FEFO (PVPS)', k: /\b(fefo|pvps)\b/, d: 'primeiro que vence, primeiro que sai. A ordem é a data de validade, não a de entrada. Usado em alimentos, remédios e químicos.' },
  { t: 'LIFO (UEPS)', k: /\b(lifo|ueps)\b/, d: 'último que entra, primeiro que sai. No Brasil não é aceito para fins fiscais.' },
  { t: 'OTIF', k: /\botif\b/, d: 'On Time In Full: % de pedidos entregues no prazo e completos. Conta só o pedido que cumpriu as duas coisas, dividido pelo total.' },
  { t: 'Lead time', k: /\blead ?time\b/, d: 'tempo total entre o pedido e a entrega (ou entre o começo e o fim de um processo).' },
  { t: 'Milk run', k: /\bmilk ?run\b/, d: 'coleta programada: um mesmo veículo passa em vários fornecedores numa rota e horário fixos, em vez de cada um entregar por conta própria.' },
  { t: 'Just in time', k: /\b(just ?in ?time|jit)\b/, d: 'receber ou produzir só o necessário, na hora em que será usado, com estoque mínimo.' },
  { t: 'Kanban', k: /\bkanban\b/, d: 'sinal visual (cartão ou quadro) que mostra o que repor ou o que fazer, e limita o que está em andamento.' },
  { t: 'Curva ABC', k: /\b(curva|classificacao|analise) abc\b/, d: 'separa os itens pelo peso no valor total: A são poucos itens com cerca de 80% do valor, B uns 15% e C muitos itens com cerca de 5%.' },
  { t: 'Estoque de segurança', k: /\bestoque de seguranca\b/, d: 'quantidade extra guardada para cobrir atraso do fornecedor ou aumento da demanda.' },
  { t: 'Ponto de pedido', k: /\bponto de (pedido|reposicao|ressuprimento)\b/, d: 'nível de estoque em que se deve comprar de novo: consumo médio por dia × lead time em dias + estoque de segurança.' },
  { t: 'Giro de estoque', k: /\bgiro (de|do) estoque\b/, d: 'quantas vezes o estoque se renova no período: consumo (ou custo das vendas) ÷ estoque médio.' },
  { t: 'Acuracidade de estoque', k: /\bacuracidade\b/, d: 'quanto o estoque do sistema bate com o físico: itens certos ÷ itens contados × 100.' },
  { t: 'Inbound', k: /\binbound\b/, d: 'a logística de entrada: do fornecedor até o recebimento e a armazenagem.' },
  { t: 'Outbound', k: /\boutbound\b/, d: 'a logística de saída: da separação e expedição até o cliente.' },
  { t: 'Picking', k: /\bpicking\b/, d: 'separação dos itens de um pedido dentro do armazém.' },
  { t: 'WMS', k: /\bwms\b/, d: 'sistema de gestão do armazém: endereços, recebimento, separação e inventário.' },
  { t: 'TMS', k: /\btms\b/, d: 'sistema de gestão de transporte: fretes, rotas, transportadoras e rastreio.' },
  { t: 'ASN', k: /\basn\b/, d: 'aviso antecipado de embarque: o fornecedor informa o que está chegando antes do caminhão.' },
  { t: 'FTL e LTL', k: /\b(ftl|ltl)\b/, d: 'FTL é a carga que ocupa o caminhão inteiro (lotação); LTL é a carga fracionada, que divide o caminhão com outras.' },
  { t: 'Demurrage', k: /\bdemurrage\b/, d: 'multa por ficar com o contêiner além do prazo livre combinado.' },
  { t: 'SLA', k: /\bsla\b/, d: 'acordo de nível de serviço: o prazo e a qualidade combinados com um cliente ou fornecedor.' },
  { t: 'KPI', k: /\bkpis?\b/, d: 'indicador-chave: um número acompanhado com meta para saber se o processo vai bem.' },
  { t: '5W2H', k: /\b5w2h\b/, d: 'plano de ação com sete respostas: o quê, por quê, onde, quando, quem, como e quanto custa.' },
  { t: 'PDCA', k: /\bpdca\b/, d: 'ciclo de melhoria: planejar, fazer, checar o resultado e agir para corrigir ou padronizar.' },
]
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const termosEm = (q: string) => { const n = fold(q); return GLOSSARIO.filter(g => g.k.test(n)) }
/** "o que é cross docking?", "qual a diferença entre FIFO e FEFO?": definição pronta. */
export function conceito(q: string): string | null {
  const n = fold(q).trim(); if (!/^(kai,? )?(o ?que (e|sao|significa|quer dizer)|qual (e )?(a diferenca|o significado)|(me )?expli\w+( (o que e|a diferenca))?|diferenca|significado)\b/.test(n)) return null
  const ts = termosEm(q); if (!ts.length || ts.length > 3) return null
  // se a pergunta traz mais assunto ("o que é o relatório de OTIF de dezembro"), não é só o conceito
  const resto = ts.reduce((s, t) => s.replace(new RegExp(t.k.source, 'g'), ' '), n).replace(/\b(kai|o|a|os|as|que|e|sao|significa|quer|dizer|qual|quais|diferenca|significado|entre|me|explica|explique|explicar|explicacao|do|da|de|para|pra|mim|um|uma|em|logistica|termo|sigla|conceito|metodo|sistema|indicador|por|favor)\b/g, ' ').replace(/[^a-z0-9]+/g, '')
  return resto ? null : ts.map(t => `**${t.t}**: ${t.d}`).join('\n\n')
}
