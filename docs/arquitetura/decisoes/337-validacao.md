# Validação DEC-CATALOGO-337 — 12/10/2026

Decisões: DEC-CATALOGO-337, 335, 334, 333 e 331. Baseline anterior preservada; sem staging, commit ou publicação.

Os pontos visuais aprovados estão implementados: etapas em linhas; cardápio discreto; sequência interna por ícones; identidade nome/horário sem produtos; Pedido com expansão independente, especificações e observações. Público, controles críticos, receitas, permissões e quantidades preservados. A função de impressão DEC-336 conserva exatamente seus 3302 caracteres.

177 testes distintos passaram em 17 arquivos: 42 dos cards/timelines/agrupamento, 16 do diretório/contratos/helpers, 58 dos adaptadores/catálogo/Presencial/Mesas e 61 da principal/seletor/recepção/entregas. Na recepção, as expectativas antigas foram ajustadas à remoção aprovada do produto no resumo; o seletor passou a devolver o foco ao botão efetivamente usado para abrir, preservando a navegação. A repetição final de recepção passou 23/23. Os 10 testes do seletor passaram após essa correção.

Tipos frontend e tipos estritos do novo backend passaram. Lint dos conjuntos alterados passou. Vite build passou; avisos de anotação PURE de dependência e tamanho de bundle são não bloqueantes. Testes foram executados com um worker, pool threads e limite de tempo adequado à lentidão local; a primeira tentativa no sandbox encontrou EPERM realpath do OneDrive e foi repetida com autorização de execução local.

guard:all passou antes da ativação: baseline, decisões, copy, escopo, protegidos, staging vazio, catálogo e primitivos. Execução via launcher npm.cmd local que encaminha ao pnpm empacotado, sem instalar dependências. Log: qa337/implementation/guard-before-activation.log na pasta de visualizações desta tarefa.

Mudança de direção humana durante a conclusão: o usuário esclareceu que as conversas devem ser nativas do ERP, na Ajuda e em Meus pedidos, com alertas enquanto aberto e push após HTTPS. O diretório inicialmente validado apontava ao WhatsApp manual. A auditoria identificou chat legado parcial/demonstrativo, sem cliente público conectado e sem envio real de áudio/mídia. A adaptação do destino e da persistência será registrada na DEC-CATALOGO-338; não foi anunciada como chat nativo pronto. Nenhuma função local nova havia sido ativada, nem mensagens enviadas ou pedidos reais alterados nesta etapa.
