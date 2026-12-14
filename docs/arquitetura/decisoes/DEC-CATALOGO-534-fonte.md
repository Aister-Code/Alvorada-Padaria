# DEC-CATALOGO-534 — Estrutura comum e identidade por setor

Status: approved_later. Fonte humana: conversa de 02/11/2026, prints `codex-clipboard-1226ca67-cbb9-4192-9013-05ef4cdf232c.jpg` e `codex-clipboard-12ad513a-948f-4b87-9c45-3ef9be10da3c.jpg`, transcrição verificável externa `qa-setores-534/aprovacao.md`.

O usuário determinou usar a estrutura, posicionamento, proporções e espaçamento do Balcão e preencher com os nomes, filas, contadores e informações já definidos para cada setor. Reforçou: “os nomes jah estao dados, apenas ajuste os elementeos correspondentes a cada setor”. O nome Delivery é verificável em `src/pages/dashboard/_lib/modules.ts`, módulo `delivery`; Encomendas mantém seu nome e agendamento.

- Reutilizar cabeçalho integrado canônico: identidade do setor na primeira linha, fila/contador na segunda, Conversas, Catálogo, Busca e Menu na ordem do Balcão. Formato Lista/Grade no menu; preservar filas e controles autorizados.
- Aplicar a Delivery do catálogo/PDV, atendimento e entregador, Encomendas, pesquisa e retorno de correção. Balcão e Mesas são referência e regressão; não inserir entregador em modalidade sem entrega.
- Manter somente uma identidade do entregador na ficha expandida, com edição autorizada acima dos CTAs. Retirar o bloco expansível repetido; preservar seus controles no menu único. Não repetir o título quando o nome cadastrado já identifica Entregador.
- Preservar nome/metadados, contato/endereço, pagamento após endereço, conferência e CTAs factuais da DEC533, valores, permissões, troco, relógios, histórico e as margens aprovadas. Dados já corretos continuam nos componentes canônicos. Agendamento de Encomendas permanece.
- Mesmos elementos em mobile/desktop, dia/noite e escalas existentes. Catálogo público e backend permanecem protegidos. Nenhuma escrita financeira, de pedido ou de acesso é autorizada pelos testes visuais; usar somente fixtures isolados.

Base de continuidade: decisões ativas DEC523, DEC527, DEC529, DEC530, DEC532 e DEC533. Contrato e baseline DEC533 arquivados antes da tarefa; alterações anteriores preservadas. Sem staging, commit ou push.
