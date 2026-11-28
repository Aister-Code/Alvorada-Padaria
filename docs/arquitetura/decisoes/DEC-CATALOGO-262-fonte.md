# DEC-CATALOGO-262 — acompanhamento operacional do Delivery

Status: approved_later. Fonte: conversa local de 06/10/2026, após DEC-CATALOGO-261.

## Aprovação verificável

O usuário enviou o print `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-41d9f2e1-5457-4c6d-9bbe-abd14909ace7.png` e propôs **Pedido recebido** no título da equipe. Depois pediu destaque a cada passo e número de pedidos nas abas Recebidos, Em preparo, Prontos e Entregas, para gerente e colaboradores autorizados.

A proposta enumerou: contadores de pedidos completos incluindo páginas não carregadas; aba selecionada com laranja existente; situação explícita distinguindo aceite de início; progresso Cozinha/Separação por pedido; aviso breve sem trocar aba/foco; linha do tempo operacional com autor/horário; visibilidade conforme função; histórico separado da contagem de trabalho, sem zero fictício em falha. Explicou que Entregas ainda é o subconjunto de Prontos destinado à entrega e que saída/entrega física pertencem à 5.2. A recomendação foi ajustar primeiro Pedido recebido, contadores, situação dos cards e avisos.

Resposta de aprovação literal:

> otimo, ao finalizar manda o print da tela aqui por gentileza

## Escopo aprovado e fontes

1. Equipe: Pedido recebido no detalhe, primeiro evento e resumo ainda pendente. Cliente mantém Pedido enviado, eventos públicos e comportamento de DEC-248/249. Depois do aceite, título/status acompanham o estado real; aceite não inicia preparo.
2. Consultas privadas, sem escrita, de contadores completos e andamento. Recebidos = não aceitos; Em preparo = aceitos ainda não prontos, distinguindo aguardando início; Prontos = todos os setores concluídos; Entregas = prontos para entrega; Separação = pedidos com trabalho pendente do setor. Não somar subconjuntos como pedidos distintos nem inventar saída, recebimento ou conclusão financeira.
3. Cards e detalhe mostram estados agregados por setor a partir das rotas/workItems canônicos. Linha do tempo privada usa envio, aceite e eventos reais de preparo, com nome do colaborador/horário e item quando aplicável. Paginação nativa e vínculos/unidade verificados. Sem dados de credencial/CPF na projeção; eventos públicos intactos.
4. Aviso breve e destaque discreto de mudança com identidade/versionamento real, sem marcar leitura no banco, mudar aba, deslocar foco, piscar continuamente ou disparar avisos ao carregar o histórico. Carregamento/falha não é contagem zero. Manter Button, cards, cabeçalhos, tipografia, cores e tokens canônicos.
5. Produção/Separação recebem contagem e progresso apenas de sua fila do Cardápio conforme permissões da DEC-249. Gerente/atendente mantêm visão autorizada da Matriz; perfis Delivery/Caixa serão conectados nos checkpoints 5.2/7.1. Filial, filas presenciais, rotas, escolhas, configurações e dados anteriores preservados.
6. Foto final real do preview solicitada pelo usuário. Validar contadores além de primeira página, transições, mistura de setores, privacidade/revogação, avisos sem roubar foco e regressões públicas. Testes isolados, build, lint e guard:all; ativação apenas do backend local já utilizado pelos previews. Nenhuma compra, publicação externa ou operação comercial de teste.

Fontes: DEC-248/249/251/256; tracking.ts, preparation.ts, attendanceOrders.ts, schema.ts e componentes canônicos atuais; screenshot e aprovação literal acima. Entrega física, pagamentos, equipamentos, ajuda sincronizada e hospedagem permanecem nos checkpoints próprios.

## Execução e validação — 06/10/2026

1. Contadores privados implementados para todo o conjunto da Matriz, sem depender da primeira página. Separação e Cozinha contam pedidos de suas próprias filas. Carregamento mostra traço; erro/revogação usa a fronteira de erro existente, sem zero fictício. Nenhuma mutação nova.
2. Resumo e detalhe da equipe distinguem Pedido recebido, Pedido aceito — aguardando início, Em preparo e Pronto/Pronto para retirada; Cozinha e Separação exibem conclusão por item. Cliente conserva suas consultas, títulos e eventos públicos. Pronto exige o fato canônico registrado, sem inferir entrega física.
3. Mudanças reais geram aviso acessível e destaque breve de oito segundos. Entrada inicial não reapresenta o histórico; mudança não troca a aba nem desloca o foco. Linha do tempo operacional paginada mostra recebimento, aceite, ações reais por item e prontidão, com autoria e horário quando registrados. Vínculo inconsistente falha fechado.
4. 138 testes em seis arquivos passaram. Após ajustes finais, repetidos os 63 testes de tracking e os 18 da página de recepção, todos aprovados. Cobertura inclui conjunto maior que a primeira página, setores mistos, paginação, ausência de escritas, transições, vínculos inválidos, funções/unidades/sessões, sem dados privados nos contadores, avisos e foco, regressões públicas. Build e lint aprovados; TypeScript explícito das entradas tracking.ts/preparation.ts sem diagnóstico. A ativação local usa codegen desabilitado; a CLI não encontra tsconfig próprio do backend, portanto os tipos foram verificados explicitamente antes da ativação, preservando configurações.
5. Funções ativadas exclusivamente em http://127.0.0.1:3210. Exportações anteriores/posteriores confirmaram 53 tabelas de aplicação e 522 registros idênticos; hashes de .env.local e configuração local preservados. Nenhum pedido comercial criado/aceito/avançado pelo agente para QA. Sem staging, commit, push ou publicação externa.
6. QA real no preview 5173: sessão existente do gerente, Recebidos 0, Em preparo 1, Prontos 0, Entregas 0, Separação 0. Pedido existente aceito, ainda aguardando início, Cozinha 0/1; detalhe conserva data de recebimento e autoria/horário do aceite. Captura mobile: C:/Users/aiste/AppData/Local/Temp/alvorada-delivery262-mobile.jpg. Captura desktop e guards finais registrados no fechamento abaixo.

A etapa 5.2 permanece pendente: atribuição ao entregador, saída, entrega/retirada e ocorrência. Confirmação de pagamento e prestação de contas continuam em seus checkpoints próprios.

## Fechamento da QA

Desktop conferido a 1280 × 720 e mobile a 319 × 704, sem rolagem horizontal. Screenshot desktop: C:/Users/aiste/AppData/Local/Temp/alvorada-delivery262-desktop.jpg. Fila Produção consultada na sessão existente: 1 pedido na cozinha, aguardando início, Cozinha 0/1; nenhuma ação comercial executada. A aba temporária de QA foi fechada e a dimensão temporária restaurada. Build e lint repetidos após o último ajuste de singular/plural acessível.

Guard final: npm run guard:all aprovado, com contrato/decisões/fontes ativos, escopo e arquivos protegidos idênticos à linha de base, staging vazio, fonte física do Cardápio e controles canônicos preservados. HEAD continua 3f15be8a8e9a779d9448c6123e661e313b1518d4. O aviso de tamanho do pacote já existente continua no checkpoint 10.6.
