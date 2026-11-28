# DEC-CATALOGO-491 — Cores das etapas na pesquisa

Decisões usadas: DEC-CATALOGO-491 (paleta aprovada) e DEC-CATALOGO-490 (alcance e comportamento dos resultados). Contrato registrado e linha de base anterior às alterações funcionais; 2.873 arquivos protegidos. Aprovação em DEC-CATALOGO-491-fonte.md. Auditoria em 491-auditoria.json.

## Resultado

OperationalQueueBadge recebe etapa semântica opcional e usa a única paleta de operationalStageTone.ts. Só OrderSearchResults informa essa opção. Abertos/Recebidos/A confirmar: azul; Agendadas: índigo; Em preparo: terracota; Prontos e assigned do entregador: verde-petróleo; Em entrega/A caminho: violeta; Entregues/Servidos: oliva; Concluídos/Histórico/finalized: cinza; Cancelado: vermelho. Rascunho mantém sua apresentação âmbar original, sem uma segunda etiqueta.

As cores seguem a etapa factual, e não a grafia do título. Cancelado prevalece sobre o destino Histórico. Balcão, Mesas, Encomendas, Atendimento/Delivery e Entregas compartilham a mesma apresentação. Cabeçalhos sem etapa informada continuam com as cores anteriores. Nenhuma alteração de fonte, formato, padding, borda, área de toque, ícones, texto, navegação, filtros, permissões, fila, contagem ou cálculo. Pago e saldo pendente permanecem nos seus componentes protegidos. As tags continuam temporárias, conforme DEC490.

## Validações

- 64 testes aprovados, zero falhas, nos relatórios tests.json e payment-tests.json. Cobrem equivalência de etapas entre módulos, exceção Cancelado, Rascunho único, navegação, retorno à origem, contraste, geometria e pagamento. Seis expectativas anteriores do teste DEC349 estavam desatualizadas: antes exigiam o negrito e a variável antiga, embora o componente já usasse 15px/600 conforme DEC481. Foram alinhadas à tipografia existente sem mudar a UI.
- Contraste mínimo medido 5.76:1, acima de 4,5:1, em todos os nove pares de cores e nos dois temas. Detalhes em contrast.json.
- TypeScript sem emissão, ESLint dos cinco arquivos TS/TSX e Prettier dos cinco arquivos e duas entradas de preview aprovados.
- Componentes reais com sessão de demonstração em memória: busca aiter encontra Aiter direto e Aister aproximado em Abertos, Prontos e Em preparo. Pago, saldo de R$ 80,00 e Rascunho continuam visíveis. Capturas mobile 360×720 em dia/normal e noite/ampliado; desktop em dia e noite. Medidas no desktop: etiquetas 15px, altura 28,625px, padding 4px 8px; no noturno ampliado a fonte acompanha a escala existente para 16,2px. Sem transbordamento horizontal no documento desktop, 1280px de viewport e scrollWidth.
- Atalho https://padaria.local:5173/?v=491 verificado pela rede local com certificado validado: raiz, componente, paleta, resultados e CSS respondem HTTP 200. Mudança somente de frontend, sem sincronização de backend nem alteração de dados reais. No aparelho, fechar e reabrir o atalho carrega a versão atual.
- Comando de fechamento obrigatório: npm run guard:all. O registro guard-all.log contém a execução após esta documentação, com verificações de baseline, decisões, escopo, protegidos, staging, fonte e primitivos. Nenhum staging, commit ou push.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-tags-etapas-491. Preview desk http://127.0.0.1:5211/.codex/qa/491-preview.html?section=balcao&theme=day&scale=normal e mobile no mesmo endereço com frame=mobile. A demonstração é isolada em memória e não grava pedidos do sistema habitual.
