# DEC-CATALOGO-497 — Retiradas e equivalentes em linha própria

Decisões usadas: DEC-CATALOGO-497, DEC-CATALOGO-496, DEC-CATALOGO-492 e DEC-CATALOGO-487. O usuário pediu explicitamente começar Retiradas no início da linha e implementar. Contrato e baseline capturados antes da alteração funcional; 2914 arquivos protegidos. Fonte verificável em DEC-CATALOGO-497-fonte.md. Sem staging, commit ou push Git.

## Entrega

O renderizador canônico mantém o contexto/sabor antes dos detalhes e apresenta cada rótulo estruturado em linha própria. Retiradas fica abaixo da sua metade, alinhado ao início do texto; Adicionais, Observação, Borda e Tamanho seguem a mesma regra quando existentes. Contextos gerais também precedem sua linha de detalhe. Mantidas a sequência geral → 1ª metade → 2ª metade, a união do numeral com metade e as personalizações do respectivo contexto.

Somente separadores e spans de apresentação foram alterados. Mantidos fontes, cores/seminegrito dos rótulos, margens, controles, quantidade, preço/subtotal/total e comandos. Não houve mudança em note/noteParts, backend, schema, permissões ou dados reais. As notas livres e metadados divergentes permanecem literais; não há extração de palavras do texto digitado. O callback de editar recebe o mesmo objeto e a nota original com os separadores antigos intactos.

A mudança é compartilhada pelos recibos do PDV/Carrinho, revisão de edição, Mesas, fichas compactas de OrderItemsPreview e versões históricas de NativeCancelledOrderItems. Cards detalhados que já possuem rótulos em parágrafos próprios permanecem como estavam.

## Validação

- 37 testes em 5 arquivos passaram, sem falhas. Incluem prefixo do rótulo no início de sua linha, contexto correto, equivalentes gerais, duas metades com mesmas retiradas, nota sem metades, fallback literal/desatualizado, numeral inseparável e dados de edição/histórico preservados.
- TypeScript do aplicativo e ESLint dos três TSX alterados passaram. Formato afetado conferido com Prettier. Executado npm run guard:all após esta documentação; resultado em guard-all.log.
- Sessão Convex-test em memória da DEC496 reutilizada, sem cadastrar opções: duas pizzas G Tradicional/Moda Alvorada, total R$ 120,00 e retiradas cadastradas Cebola/Orégano em ambas as metades. Conferidos mobile 360×720 dia/normal e noite/ampliado e desktop 1280×720; capturas na auditoria.
- Desktop: o contexto da primeira metade termina em y=332 e sua linha Retiradas começa em y=332; a segunda termina em y=372 e Retiradas começa em y=372. As duas linhas começam em x=364,421875, display:block, com rótulo antes do valor e sem overflow horizontal. CTA e demais controles mantidos.
- Atalho https://padaria.local:5173/?v=497 verificado por IP da rede local com certificado validado, HTTP 200 e marcador novo data-order-item-detail-row no módulo entregue. Backend existente rejeita a credencial inválida de teste; sem deploy ou mutações comerciais reais.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-rotulos-linha-497. Preview mobile: http://127.0.0.1:5215/.codex/qa/497-preview.html?frame=mobile&section=balcao&theme=day&scale=normal. Cada recarregamento cria uma sessão isolada em memória.
