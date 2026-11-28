# Validação DEC-CATALOGO-509

Proposta aprovada aplicada no componente canônico de fichas operacionais. Na parcial retraída, itens e total original compartilham a linha com divisória vertical, além da linha horizontal padrão. Parcial e valor agregado ficam juntos; A pagar e o saldo maior são a conclusão da leitura. Número e horário usam o mesmo token da linha dos itens, proporcional à escala da tela, com limite de encaixe em larguras pequenas.

Na expandida, a contagem não é repetida no cabeçalho: permanecem as quantidades junto aos itens. Antes das ações, o resumo apresenta Total original, Parcial com valor ao lado e Saldo a pagar com valor maior/negrito. Os fatos auxiliares e a comanda não repetem o mesmo recebido/saldo quando o resumo compartilhado já está presente. Método, troco, consulta, histórico e elegibilidade de recebimento continuam disponíveis.

O expansor permanece o mesmo controle canônico com alvo de 44px. Sua posição visual foi alinhada ao valor dentro do próprio resumo, em vez de ficar posicionada sobre o bloco completo. Controles de navegação e retorno continuam montados. Sem pagamento, quitado, rascunho, problema e devolução mantêm os estados existentes; nenhum recebimento foi inferido a partir de preferência. Soma, coerência de versão/total, etapa e permissões permanecem as de DEC506/507/508.

## Verificações

- 133 testes aprovados em 5 arquivos, cada relatório conferido por caminho, quantidade e sucesso. Incluem Balcão, Mesas/comanda, recepção/Delivery e comercial/Encomendas; abrir/recolher, total original, agregado factual, estado Pago e ausência de contagem ou saldo repetidos.
- A rodada inicial de cinco arquivos saiu com código 1 e relatório parcial de 42 casos aprovados; a suíte da ficha não entrou naquele relatório. A execução isolada terminou com 90 casos aprovados. Após o ajuste final do expansor, as cinco suítes foram repetidas sequencialmente, cada uma com saída zero; somente essa rodada final compõe o total acima.
- TypeScript, ESLint e Prettier concluídos com saída zero. Guard obrigatório, resultado e log: C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-ficha-parcial-509/guard-result.json e guard-all.log; esses arquivos registram a execução final após a documentação.
- Conferência real do frontend com backend de teste em memória: compacto e expandido de Balcão dia/360px, Mesas noite/320px/fonte ampliada e retorno à mesma etapa. Medidas registradas em ui-measurements.json e capturas com SHA256 na auditoria. Nenhum pagamento comercial ou dado real foi registrado.
- Atalho HTTPS validado com certificado ativo e oito respostas 200 em https://padaria.local:5173/?v=509. Backend, schema, ambientes e arquivos gerados não foram alterados.
- Linha de base capturada antes do código e preservada; não houve recaptura nem alteração fora do contrato. Sem staging, commit ou push.

Decisões usadas: DEC-CATALOGO-509, DEC-CATALOGO-508, DEC-CATALOGO-507, DEC-CATALOGO-506 e DEC-CATALOGO-495. Evidências: C:\Users\aiste\.codex\visualizations\2026\10\26\01a17864-91a6-7222-b672-1b70dc7720da\qa-ficha-parcial-509.
