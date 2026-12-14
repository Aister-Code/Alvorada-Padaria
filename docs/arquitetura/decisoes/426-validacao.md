# Contorno dos setores — Grade alinhada ao catálogo

Data: 21/10/2026. Decisões usadas: DEC-CATALOGO-426, DEC-CATALOGO-424 e DEC-CATALOGO-423. Fonte humana e referência de catálogo em DEC-CATALOGO-426-fonte.md.

## Resultado

ManagerSectorCard usa contorno externo de 1,5 px na Grade, com #d9d1c4 do catálogo no dia e o token canônico --catalog-control-border à noite. O mesmo componente atende Delivery, Balcão, Mesas, Encomendas e Pendências, expandidos ou recolhidos. A Lista continua sem caixa por setor.

Nenhuma alteração de fundo, hierarquia, tipografia, ícones, controles, contagens, destino das ações, dados ou permissões. Sem faixa superior ou caixas internas adicionais. Catálogo, tokens globais, login e todas as outras telas ficaram protegidos. O comentário de documentação do componente foi atualizado para descrever a borda neutra da Grade.

## Validação

Evidências em C:/Users/aiste/AppData/Local/AlvoradaERP/qa426.

- Sete testes existentes de ManagerSummary aprovados (tests-final.log). Exercitam origens, contagens, destinos, expansão, preferência Grade/Lista e isolamento da fila. A primeira execução não iniciou o worker por timeout; a repetição concluiu sem erros. Nenhum teste existente foi alterado ou teste que espelha CSS foi adicionado.
- ESLint e Prettier aprovados (lint.log e prettier.log).
- Build TypeScript/Vite aprovado (build.log), com os avisos anteriores de anotação da dependência Zod e tamanho de bundle preservados.
- npm run guard:all aprovado integralmente (guard.log): baseline, contrato/decisões/fontes, copy, escopo, protegidos, staging, catálogo e primitivas canônicas.
- Conferência em navegador usando o fixture protegido existente .codex/qa/424-mobile.html e os componentes reais em 360 px, dia/noite: contorno reforçado na Grade e Lista sem caixas. Capturas grade-dia-noite.png e lista-dia-noite.png. A preferência foi restaurada para Grade ao finalizar. Dados ilustrativos; nenhuma autenticação, solicitação ou operação em pedido real.
- preservation-proof.json confirma que a única mudança de produto é a classe de contorno da Grade e seu comentário explicativo.
- scope-proof.json compara com task-start.json capturado antes da edição do contrato: somente arquivos autorizados alterados, nenhum protegido alterado, HEAD/branch preservados e staging vazio. Contrato, baseline e componente anteriores preservados no mesmo diretório. Sem commit, push, implantação de backend ou publicação.
