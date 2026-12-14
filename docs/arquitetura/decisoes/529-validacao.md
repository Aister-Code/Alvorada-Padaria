# Validação DEC-CATALOGO-529

- 340 testes distintos passaram, sem falha final: modelos/projeções, cidade local/externa/ausente, ficha recolhida/expandida nos contextos comuns, pagamento, permissão do menu, recepção, encomendas e retorno de pagamento. Relatórios intermediários preservados; agregação considera a execução mais recente de cada teste.
- Testes antigos da projeção foram atualizados para o destino agora aprovado, mantendo isolamento de unidade, ausência de registros privados brutos, imutabilidade do pedido e ausência de lançamento financeiro. O teste da recepção verifica endereço direto, preservando as verificações de credencial e histórico.
- TypeScript: 17 diagnósticos preexistentes somente em testes; nenhum diagnóstico em código funcional. Esses arquivos não relacionados foram preservados.
- Lint dos arquivos alterados e formatação: passaram. Guard final e hashes em `529-auditoria.json`.
- Backend local `http://127.0.0.1:3210`: prévia e aplicação concluídas sem excluir índices. Não houve deploy remoto.
- HTTPS do atalho `https://padaria.local:5173/?v=529-ficha-entrega`: cinco rotas responderam 200 com certificado validado, incluindo os módulos atualizados.
- Navegador: endereço abaixo do contato, cidade local omitida; outra cidade em âmbar legível no modo noite; total 120, parcial 50 via Pix, saldo 70, cobrança em dinheiro e troco registrado 30. Menu único abre o formulário autorizado sem salvar mudanças.
- Evidências externas em `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-ficha-entrega-529/`: contrato/baseline DEC528, originais DEC529, relatórios e imagens `mobile-cabecalho.png`, `mobile-pagamento.png`, `outra-cidade-noite.png`.
- Demonstração em memória; nenhum pedido, pagamento ou impressão física real. Sem commit, push ou staging. Previews antigos desta conversa foram encerrados para liberar memória; sistema LAN, backend e previews 528/529 preservados.
