# DEC-CATALOGO-367 — Validação

Decisão: DEC-CATALOGO-367, aprovada nesta conversa; fonte em DEC-CATALOGO-367-fonte.md. Preservadas as decisões anteriores declaradas no contrato, incluindo DEC-CATALOGO-366 (preparo autorizado), 365 (painel do gerente), 363 (produção) e 342 (cards).

## Oito pontos

1. Confirmação central verde `Pedido #000004 pronto`, com número em negrito. Usa o estado factual lido no servidor depois do handler autorizado existente.
2. Conclusão parcial mostra `Seus itens foram concluídos`. Não antecipa a passagem do pedido inteiro a Prontos.
3. A saída usa uma fotografia temporária do card com contorno verde, inerte e oculta da árvore de acessibilidade. Não atrasa a gravação nem muda a ordem da fila.
4. O próximo card mantém seu contorno normal. Somente o número recebe duas pulsações suaves e temporárias, sem desaparecer.
5. O efeito exige uma conclusão confirmada e substituição compatível com as identidades anteriores. Não surge em atualizações comuns, nem se repete por re-render; troca de contexto ou formato o descarta. Outro item do mesmo pedido não representa um pedido novo.
6. O cancelamento integrado usa comprovante com X composto dos ícones existentes da biblioteca local. Rótulos, confirmação, responsável e autorização permanecem; exclusão de item não foi alterada.
7. Integração compartilhada nas filas Delivery/Todos, Balcão, Mesas e acessos de Produção (central, cardápio e presencial).
8. Temas dia/noite e fonte ampliada preservados. Movimento reduzido usa destaque estático temporário, sem animações de saída ou do número.

## Testes e verificações

- 123 testes de interface: ação autorizada no card, transição por identidade, cancelamento, produção, filas e aviso central.
- 71 testes de servidor: preparo no card, catálogo, presencial, produção e jornada. Asserções adicionais conferem retorno parcial e retorno final factual.
- Tipagem da aplicação e do servidor, ESLint dos arquivos alterados, formatação e build de produção aprovados.
- 48 cenários visuais isolados em larguras 320, 390, 736 e 1280, nos dois temas: Grade/Lista, expansão, fonte G, confirmação, erro, conclusão parcial, Produção e movimento reduzido. Sem erro de execução ou transbordamento horizontal; ações de preparo mantiveram altura mínima de 44 px.
- Seis substituições conferidas: número seguinte com duas iterações finitas ou destaque estático em movimento reduzido, confirmação verde centralizada e saída verde inerte. O destaque termina automaticamente. Screenshots conferidos visualmente.
- `npm run guard:all` aprovado: contrato/decisões, linha de base, escopo, protegidos, staging vazio, origem do catálogo e primitivos canônicos.
- Ativação no backend local `127.0.0.1:3210` após backup completo antes, simulação sem exclusão de índices e publicação com geração de arquivos desabilitada. Backup completo depois: 823 registros antes/depois, nenhuma tabela de negócio alterada e nenhuma tabela de schema adicionada. As cópias estão na pasta qa334 já autorizada (`367-before-data.zip` e `367-after-data.zip`).
- Protegidos de configuração/schema/gerados com hashes preservados. HTTP do preview `127.0.0.1:5173` e módulos das filas retornaram 200. A consulta registrada continua recusando sessão fictícia com `client_unauthenticated`; nenhuma mutação de pedido real foi usada na conferência.
- Auditoria de fonte: somente arquivos permitidos, nenhum protegido alterado, staging vazio, branch e HEAD preservados.

Evidências técnicas: pasta local `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa367`. QA visual isolada com transporte fictício; nenhum pedido real operado.

Sem staging, commit ou push. Usuários, PINs, permissões, schema, índices e configuração de ambiente preservados.
