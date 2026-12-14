# DEC-CATALOGO-481 — fila destacada e situação contextual

Fonte humana verificável nesta conversa: após a proposta de hierarquia e elegibilidade, o usuário aprovou “excelente, implemente em todos os elegíveis: destaque maior para a fila e retire do card o status repetido, mantendo Pago, saldo pendente e as diferenças de etapa. mostre no mobile e desk”. Referência visual vigente: https://padaria.local:5205/.codex/qa/480-desk.html?theme=day&scale=normal; captura local qa-ficha-atual-480/desktop-corrected.png e fatos desktop-current.json na pasta de evidências desta conversa.

## Proposta aprovada

A fila informa o contexto; a ficha mantém o que acrescenta informação. Aumentar um nível a fonte do contexto (13 para 15 na escala normal existente), com seminegrito e contador de peso menor, respeitando a escala de leitura. A hierarquia permanece abaixo do título da página e do nome do cliente. Reutilizar os seletores e selos canônicos, cores e superfícies já existentes; nenhuma nova faixa, variante local ou ação. Contextos que já são títulos de seção, como os setores do WhatsApp, conservam a hierarquia aprovada.

Ocultar exclusivamente uma situação operacional que coincide com a fila específica: Aberto/Abertos, Em produção/Em preparo, Pronto/Prontos, Entregue/Entregues, Servido/Servidos, Concluído/Concluídos e A caminho/A caminho. Reaberto, aguardando produção, etapas diferentes, cancelamentos, revisão, conferência, recebimento, responsáveis e impedimentos permanecem. Pago, saldo pendente e Rascunho nunca são deduzidos da fila nem removidos por esta regra.

## Elegibilidade auditada

- Balcão e filas específicas de Mesas: retirar apenas a repetição real; manter quantidade, modalidade/mesa quando já exibidas, pagamento, nomes, número/horário e total. Histórico, Todos do balcão e mapa/comanda são contextos mistos e conservam suas situações. Nenhum separador órfão quando a situação é omitida.
- Entrega: retirar A caminho/Entregue somente quando coincidem com a fila específica; conservar estado de recebimento, retorno à loja, conclusão financeira, problema e diferenças de etapa. O detalhe mantém a fila de origem para que a ficha retida possa mostrar sua situação atual diferente, conforme DEC480.
- Produção presencial/cardápio, recepção/acompanhamento do catálogo, setores do WhatsApp, Conferência e Financeiro: ampliar o contexto nos seletores/selos compartilhados que usam texto auxiliar. As fichas auditadas não repetem literalmente sua fila ou apresentam subestados importantes; conservar modalidade, setor, conferência e fatos financeiros. Não remover status de item ou eventos do histórico.

## Limites

Mudança somente de apresentação. Preservar consultas e mutações, autorização, unidade, setor, atribuição de entregador, preços, total, itens, etapas, histórico e contadores nativos. A omissão usa uma comparação explícita e limitada a situações operacionais, sem interpretar pagamento ou dados desconhecidos. A fila original continua sendo o contexto da seleção retida; dados atuais continuam da DEC480. Esta decisão substitui apenas a repetição da situação prevista na terceira linha da DEC476, conservando sua composição, controles e restante do padrão visual.

Validar nos componentes reais em mobile e desktop, dia/noite e escala de leitura; dados de conferência em memória, sem escrita em pedidos reais. Preservar https://padaria.local:5173/, manifesto, worker, ambiente e backend. Executar guard obrigatório. Sem staging, commit ou push.
