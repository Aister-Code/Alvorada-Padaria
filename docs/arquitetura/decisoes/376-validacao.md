# Validação — DEC-CATALOGO-376

Solicitação: campo Motivo identificável e com destaque breve na abertura do retorno, em dia/noite, e ícone de retorno presente na Grade. Fonte e aprovação em `DEC-CATALOGO-376-fonte.md`; DEC-CATALOGO-375 e demais autorizações anteriores preservadas no contrato.

## Resultado

- ReturnDialog reutiliza Input e catalogContactFieldClassName canônicos. Campo com fundo branco no dia e superfície #24251f/contorno #817968 à noite; orientação suave igual à do motivo de cancelamento. Somente a borda decorativa pulsa duas vezes, 650 ms por pulso. Texto e campo mantêm opacidade 1. Preferência de movimento reduzido desativa a animação e mantém o destaque estático.
- Ícone único de retorno da DEC375 verificado ao lado do expansor na Grade recolhida e expandida, e na faixa de ações da Lista. Nenhum segundo ícone ou regra nova foi necessário. Preservados disponibilidade por permissão, destinos, motivo, fingerprint, confirmação e gravação única.
- 72 testes aprovados em OrderActionsMenu, OrderSummaryCard e acompanhamento. Os testes existentes cobrem posição/unicidade na Grade/Lista, revogação de permissão, confirmação, motivo obrigatório, conflito, bloqueio e sucesso somente após salvar.
- 72 cenas visuais isoladas em larguras 320/390/1280, dia/noite, Delivery/Balcão/Mesas, Grade/Lista/expansão/diálogo, com fonte maior. Sem overflow detectado nos controles e sem erros JavaScript. Mais 26 verificações de campo, incluindo fundo opaco, contorno, área mínima de 44 px, texto estável, dois pulsos finitos, reabertura e movimento reduzido. Seis verificações de gravação fictícia única e sucesso após resposta.
- TypeScript, ESLint, Prettier, build e npm run guard:all aprovados. Relatórios em qa376/types-status.json, lint-status.json, formatCheck-status.json, build-status.json e guard-status.json na pasta de visualizações desta conversa.
- HTTP 200 no preview local e LAN 10.1.1.169:5173. Módulo servido contém data-return-reason atualizado. A verificação de comportamento usou somente dados fictícios isolados, sem escrever pedidos reais.

Evidências: qa376/source-before.json, baseline-capture.json, ui-tests.json, visual-proof.json, motivo-dia-animado.png, motivo-noite-animado.png e respectivas variantes de movimento reduzido. Auditoria final em qa376/source-audit.json. Nenhuma alteração em backend, usuários, permissões ou dados reais; sem staging, commit ou push.
