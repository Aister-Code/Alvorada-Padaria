# DEC-CATALOGO-273 — Proprietários e Centro de Atenção no cabeçalho

## Fonte verificável: mensagens da conversa local de 06/10/2026

Pedido literal do usuário: “transfira o centro de atencao para o lado direito da agenda, em forma de icone. remova o icone de matris, escreva matriz apos gerente, substitua gerente por proprietaria (jailson tbm é proprietario - gerente ainda nao tem colaborador ativo. proprietario possui todas as permissoes.”

Pergunta literal: “Ruth e Jailson, como proprietários, devem ter acesso completo à Matriz e à Filial ou manter as unidades atualmente vinculadas a cada um? Hoje Ruth tem Matriz e Filial; Jailson tem somente Matriz.”

Resposta literal: “Acesso completo à Matriz e à Filial”.

## Execução delimitada

1. Ruth 001 passa de gerente a proprietaria; Jailson 002 passa de caixa a proprietario. Ambos recebem matriz e filial-1. O perfil gerente continua disponível, sem atribuição aos dois proprietários. O gênero do nome de perfil não muda sua regra de autorização.
2. Política única de proprietário permite todas as ações operacionais existentes, no cliente e no servidor, mantendo autenticação, unidade, modos, versões e integridade dos pedidos. Administração técnica da conta reservada 700 permanece separada.
3. Configuração interna auditada e repetível valida nomes, perfis e unidades anteriores; preserva IDs, PINs, demais campos e históricos. Sessões ainda válidas desses dois operadores recebem o perfil e unidades atualizados sem renovar prazo, recriar credenciais ou reativar sessões inválidas. Novos bootstraps recebem os mesmos perfis.
4. Cabeçalho reutiliza botão canônico da Agenda para Centro de Atenção, à direita dela, com sinal somente quando existem pendências reais. O painel atual e suas ações são preservados, removendo os dois acessos redundantes do corpo/rodapé.
5. O cabeçalho apresenta Proprietária · Matriz / Proprietário · Matriz (Filial quando for a unidade atual) no lugar do ícone da unidade. Logo, Agenda, menu, oliva, escala e proporções aprovadas permanecem. O indicador canônico das demais páginas não é removido.

## Bases mantidas

DEC-CATALOGO-264: Ruth 001, Jailson 002 e Admin 700, sem alterar códigos ou histórico.
DEC-CATALOGO-271/272: quatro atalhos na primeira linha, segunda linha horizontal com margens alinhadas e todos os demais destinos preservados.

Sem staging, commit, push, publicação online ou avanço nos checkpoints financeiros. A ativação é somente no backend local já utilizado pelo preview.

## Evidências da execução

- Migração interna aplicada a `http://127.0.0.1:3210`: dois operadores configurados e uma sessão válida atualizada, sem renovar prazo. Duas entradas `owner_profile_configured` registram estado anterior/posterior e DEC-CATALOGO-273 como autoria de configuração.
- Comparação dos snapshots locais: 56 tabelas e 513 registros operacionais iguais; demais operadores, PINs, campos, sessões inválidas e eventos históricos preservados. Nenhuma configuração local de conexão alterada.
- 532 testes do backend passaram, incluindo 15 de migração/permissões dos proprietários, conflito, idempotência, unidades, sessões, conta técnica reservada e aceite/preparo com autoria real.
- 42 testes de cabeçalho, navegação, rodapé e indicador canônico passaram. A suíte ampla do frontend executou 699 testes: 691 passaram, cinco excederam o prazo de 5 segundos e três testes antigos falharam. Os 25 testes do checkout passaram isoladamente com prazo de 20 segundos. As mesmas três falhas restantes foram reproduzidas na cópia do código anterior: seletor genérico de status em Clientes/aceite e expectativa desatualizada da aba Entregas na recepção. Nenhum arquivo protegido de teste foi modificado para mascará-las.
- Lint, build e `npm run guard:all` passaram. Conferência de 1.408 hashes da linha de base: nenhuma mudança protegida, HEAD mantido e staging vazio.
- QA real em 319/360 px: Centro de Atenção abre observações existentes e solicitações de PIN; três controles do cabeçalho têm área de toque 44 × 44 px e ícones canônicos de 20 px. Nome e perfil/unidade permanecem legíveis; em largura estreita o texto da unidade pode quebrar linha, sem diminuir fonte ou encobrir controles.
- Segunda linha preserva Separação, Cardápio, Clientes, Estoque, Gestão e Usuários. Centro de Atenção permanece disponível uma única vez no cabeçalho, à direita da Agenda; gerentes futuros também usam esse acesso.

Evidências locais:

- `C:/Users/aiste/AppData/Local/Temp/alvorada-273-data-comparison.json`
- `C:/Users/aiste/AppData/Local/Temp/alvorada-273-file-comparison.json`
- `C:/Users/aiste/AppData/Local/Temp/alvorada-273-prior-test-failures.json`
- `C:/Users/aiste/AppData/Local/Temp/alvorada-273-checkout-recheck.json`
- `C:/Users/aiste/AppData/Local/Temp/alvorada-273-proprietaria-mobile.png`
- `C:/Users/aiste/AppData/Local/Temp/alvorada-273-proprietaria-mobile-360.png`
