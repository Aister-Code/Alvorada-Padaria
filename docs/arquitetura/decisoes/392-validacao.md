# Entregador: nome, situação atual e ações

Data: 19/10/2026. Decisões usadas: **DEC-CATALOGO-392**, **DEC-CATALOGO-391** e **DEC-CATALOGO-389**. Aprovação e alcance em [DEC-CATALOGO-392-fonte.md](DEC-CATALOGO-392-fonte.md).

## Resultado

A seção expandida Entregador apresenta uma única identificação nominal, situação atual e ações disponíveis. A faixa de etapas, dicas genéricas, título Delivery repetido e autoria/data de fatos anteriores foram retirados desse corpo. A superfície expandida usa InlineOrderSection e os tokens existentes, sem acrescentar outro cartão dentro dela.

O nome da projeção leve permanece no cabeçalho retraído. Ao expandir, esse resumo é ocultado e o nome atual consultado por DispatchControl aparece no corpo, junto da situação e do ícone canônico de edição. Isso evita repetição e mantém a identificação correta quando o detalhe atualiza antes da lista. A expansão é controlada pela API já existente de InlineOrderSection; não cria uma consulta adicional. CourierAssignment conserva seu padrão nos demais consumidores e pode omitir somente o nome visual quando o host já o apresenta. O nome continua no rótulo acessível do ícone.

Os rótulos de situação refletem apenas fatos atuais: aguardando escolha, aguardando recebimento, aguardando saída, a caminho, entregue, retorno confirmado, conclusão ou cancelamento. Problema ativo conserva descrição e bloqueios. Ler esses rótulos não executa uma etapa, nem presume recebimento, saída, pagamento ou retorno.

Os eventos continuam em **Histórico do pedido**, com os componentes de conferência, timeline, impressão, alterações e eventos paginados existentes. O controle autônomo usa o mesmo título. Autor, horário, motivo e auditoria não foram apagados ou regravados.

## Elegíveis e preservação

- Filas compartilhadas de Delivery/Entregas: Prontos, A caminho e Entregues, nas origens catálogo e presencial, incluindo pedidos de encomenda vinculados à entrega.
- Atendimento de pedidos do cardápio que usa DispatchControl completo: recebe o mesmo resumo simplificado e mantém seu histórico.
- Encomendas e filas financeiras que usam receiptOnly: permanecem com seus controles enxutos, sem receber timeline, eventos ou ações duplicadas. Retirada e mesas não ganham controles de entregador.

Condições de escolha/troca, recebimento físico antes da saída, registro de problema/solução, saída, entrega, retorno de cancelado, retorno à loja e controles financeiros permanecem. A autorização gerencial para retornar etapas não foi alterada. Backend, dados, schema, autenticação, notificações, usuários, senhas, dependências e configuração ficaram protegidos.

Comparação normalizada com a fonte anterior confirmou igualdade do escopo de acesso, dos handlers de recebimento/despacho, dos botões de recebimento/saída/retorno, de receiptOnly, dos leitores de eventos/histórico e do handler de escolha de entregador. Prova: behavior-preservation.json.

## Validações

- **226 testes aprovados, zero falhas, em 11 arquivos.** São 49 de despacho, seis do seletor, 16 de conferência/escolha, quatro da página de entregas, 40 de finanças, 14 de timelines, três do início do histórico, cinco do histórico de impressão, 12 de pedidos agrupados, oito de encomendas e 69 contratos do cardápio.
- Os seis casos novos verificam nome único atualizado antes da lista, origens catálogo/presencial nos dois temas, editor acessível com nome no host, leitura/paginação do histórico somente ao abrir, ausência de escrita na expansão e situações atuais de recebimento/saída/entrega. As asserções existentes de permissões, problema/solução, concorrência, revogação e confirmações permanecem.
- A expectativa antiga de um details de acompanhamento no corpo foi atualizada para zero, preservando as verificações de todos os eventos no histórico e do CTA de saída. Três interrupções da execução preliminar ocorreram enquanto a prévia era compilada; os mesmos casos passaram na regressão completa sequencial, sem alterar timeout ou enfraquecer asserções.
- Prettier e ESLint dos quatro arquivos TS/TSX alterados aprovados, sem erros ou avisos. npm run build aprovado, incluindo TypeScript; o Vite informa tamanho de bundle e comentários de dependência, sem mudança de configuração para silenciá-los.
- Prévia isolada com DispatchRows, controles e histórico reais, dados fictícios e transporte simulado. Modo dia em 360 px; modo noite em 320 px com zoom. Nome, situação, ícone de editar, registro de problema, histórico separado e CTA de saída conferidos. Editor canônico abriu e fechou sem seleção; histórico mostrou fatos, autor e horário. No cenário de 320 px, contentWidth=viewport=320, sem rolagem horizontal. Não é teste físico de um celular.
- O preview local do módulo atualizado respondeu HTTP 200. Navegador temporário fechado, viewport restaurado e servidor isolado encerrado. Nenhum pedido real foi usado na verificação visual.
- O fechamento é verificado por npm run guard:all, com resultado em guard.log: contrato/fontes ativas, baseline, escopo, protegidos, staging, copy, catálogo e primitivos. Hashes completos e cópias anteriores preservados; auditoria final em scope-proof.json.

## Comunicação externa

Mantida em espera. Nenhuma mensagem ou push real enviado; nenhuma publicação, ativação de HTTPS/domínio/túnel/hospedagem ou deploy de backend. Sem staging, commit ou push.

Evidências: C:/Users/aiste/.codex/visualizations/2026/10/19/01a15491-b760-7ea3-ab60-179cfd07ee6a/qa392/ — source-before.json, before/, regression-tests.json/.log, lint.json, build.log, behavior-preservation.json, scope-proof.json, guard.log, visual-proof.json, entregador-dia-360.png, entregador-noite-320-zoom.png e historico-noite-320.png. Relatórios preliminares foram mantidos nessa mesma pasta; o resultado consolidado é regression-tests.json.
