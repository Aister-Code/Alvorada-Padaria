# Validação DEC530

- 185 testes direcionados passaram em seis arquivos: cabeçalho comum, autoria, contato, comunicação financeira, bloco inline e fluxo de avisos. Incluem abertura correta, credencial/unidade/rota, ausência de snapshot autorizado, preservação do foco do expansor, versões dia/noite e recolhida/expandida.
- O mock antigo de sessão da suíte de avisos foi ajustado para manter o contexto real exportado; verificações de autorização e navegação foram preservadas. Teste de montagem financeira usa snapshot coerente pela interface existente.
- TypeScript mantém 17 diagnósticos antigos em testes sem relação; conferir `types-final.log`. Nenhuma regra financeira ou backend foi alterada nesta decisão.
- Área de toque do contato continua 44 px. Seu espaço visual e o efeito de altura do menu foram reduzidos. Metadados expandidos adaptam a fonte e conservam ID e nome acessível; formato recolhido preservado.
- Preview isolado com dados fictícios, UI real e snapshot autorizado de demonstração; não houve alteração de pedido real, envio de mensagem, impressão ou registro de pagamento.
- Atalho `https://padaria.local:5173/?v=530-cabecalho-correcao`: cinco rotas responderam 200, certificado HTTPS validado. Não foi necessário deploy de backend.
- Guard final, lint, hashes e imagens na evidência `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-cabecalho-correcao-530/`. Contrato e baseline DEC529 preservados, sem commit/push/staging.
