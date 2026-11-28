# DEC-CATALOGO-332 — Registro de validação

Escopo aprovado: Todos por setor, ações em três pontos no detalhe e X nos menus elegíveis. Referências visuais: DEC-CATALOGO-331, 330 e 328.

1. Todos conserva a origem de pedidos do cardápio, com próxima ação determinada pelos fatos existentes. Setores na sequência aprovada e cores somente no título/indicador; cards canônicos preservados.
2. Pedido único, mais antigo primeiro dentro do setor, etapas paralelas no card, arquivo inicialmente recolhido e paginação nativa por setor. Onze testes novos de agrupamento, 23 de recepção e cinco de sequência passaram.
3. OrderActionsMenu compartilhado nas telas elegíveis. Ação principal preservada fora do menu; solicitação de cancelamento reutiliza o fluxo existente. Dezoito testes específicos do menu passaram, incluindo referência comercial autorizada na produção e ausência dela para os demais colaboradores.
4. Retorno grava destino real, motivo, ator e horário, valida autorização/revisão/idempotência e mantém os fatos anteriores. Vinte e um testes novos e 42 regressões de preparo/conferência passaram.
5. Detalhes integrados: Delivery/Atendimento, Entregas, Caixa, Balcão, Mesas, Conferência, preparo do cardápio e preparo presencial. A autorização comercial continua no backend existente; referência comercial do preparo do cardápio disponível somente a gerente/proprietário. Argumentos das consultas são sanitizados para não enviar o campo de setor da produção.
6. Menu principal: X superior direito visível durante rolagem. A conferência mobile encontrou o botão Meu perfil ocupando a linha inteira; um contêiner flexível agora reserva os 44 px do fechamento sem mudar o MenuItem canônico.
7. Funções: X com identificação preservada.
8. Compartilhar cardápio: X junto ao título.
9. Seletor: X no desktop; mobile preservado.
10. Outros acessos: X somente no painel expandido; base fixa preservada.
11. Fechamentos existentes e expansões inline conservados. Os itens 6–11 passaram em 46 testes.
12. Checagem de tipos, lint, guard completo e build passaram. Conferência visual dos componentes reais com dados fictícios realizada no navegador em 390 × 844, nos modos dia/noite e fontes P/M/G; seletor e menu de ações conferidos também em desktop. Sete setores mantêm a ordem, cores, escala de leitura e cards únicos, sem transbordamento lateral. Arquivo inicia recolhido e expande ao comando. X permanece dentro do painel principal; funções, compartilhar, filas e dock mantêm fechamento canônico. Dock permanece fixo à base. Evidências externas: qa332/visual-matrix.json e capturas qa332/todos-{Dia,Noite}-{P,M,G}.png, qa332/acoes-{Dia,Noite}-{P,M,G}.png, qa332/menu-principal-noite-G.png, qa332/funcoes-noite-G.png, qa332/filas-noite-G.png e qa332/dock-noite-G.png.

Os testes não alteram pedidos ou usuários reais. Backend local 3210 atualizado sem codegen: .env.local e arquivos gerados preservados byte a byte (qa332/local-backend-update-audit.json).

A regressão de produção conserva uma falha anterior documentada em DEC-CATALOGO-331: timeline pública espera submitted/preparing/ready e recebe submitted/accepted/preparing. Não foi corrigida fora do escopo aprovado.
