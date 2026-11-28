# Validação DEC-CATALOGO-324

1. CTA da Sacola corrigido para Fechar pedido nas duas ocorrências compartilhadas do rótulo em src/pages/catalog/page.tsx. Não há condicional de tema para a copy.
2. Preview mobile 390 × 844 no endereço http://192.168.1.31:5173/cardapio: sacola com Fechar pedido em Claro e Noite; toque abre Seus dados com Ir para pagamento; voltar retorna à sacola mantendo Fechar pedido. Aparência anterior restaurada após a conferência. Nenhum pedido foi enviado.
3. Testes: 116 aprovados, zero falhas, em checkout.test.tsx, customerContext.test.tsx e page.contract.test.tsx. Jornada light/dark confirma o rótulo correto e ausência de Continuar/Finalizar pedido na Sacola, mantendo validação dos dados e navegação. Seletores antigos dos testes de contexto foram atualizados para as copies atuais.
4. Uma execução paralela encontrou atraso transitório no primeiro avanço assíncrono para Pagamento. Caso aprovado isoladamente e todas as suítes aprovadas na execução sequencial final. Nenhum timeout ou regra funcional foi alterado.
5. TypeScript tsc -b e ESLint dos três arquivos alterados aprovados.
6. npm run guard:all foi tentado, mas npm está indisponível no PATH. Os mesmos nove scripts da cadeia foram executados diretamente com o Node instalado: todos aprovados.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa324/sacola-dia.png e sacola-noite.png; final-tests.json e guards.json.

Decisão utilizada: DEC-CATALOGO-324. Contrato e linha de base anteriores à edição funcional. Delta da página: somente duas substituições de rótulo; navegação, preço, envio e permissões preservados. Sem staging, commit ou push.
