# DEC-CATALOGO-447 — Início direto e enxuto do PDV

## Fonte humana

Pedido explícito do usuário nesta conversa: “tela inicial do meu pdv esta assim, ajuste de forma que fique apenas o fundamental para jah iniciar com leitor de codigo de barras ou digitar codigo ou nome do produto. seria interessante ter acima o nome do cliente, como padrao o cliente a vista, correto?”

Estado observado: [447-estado-atual.jpg](447-estado-atual.jpg), cópia do print enviado pelo usuário `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-42b3abe8-e1dc-4e27-9c56-247387741d1a.jpg`. Mostra Novo pedido destacado, instrução permanente para abri-lo, busca, cupom vazio, confirmação desabilitada e cancelamento antes de existir pedido.

Referências funcionais locais: `convex/clients/registry.ts` e `registry.test.ts` reservam o cadastro geral 0001 Consumidor final; `CustomerPicker.tsx`, `NovoPedidoModal.tsx` e `OperationalAppearanceMenu.tsx` são os componentes canônicos de identificação, configuração e menu; DEC446 mantém seleção explícita e Adicionar, preços e financeiro.

## Contrato aprovado pelo pedido de ajuste

1. Entrada do PDV pronta para pesquisa, com cliente padrão **Consumidor final** acima da busca e foco na busca. Usar o cadastro geral existente; não criar/renomear cliente, marcar pagamento à vista, receber ou quitar automaticamente. À vista é condição financeira, não identidade de cliente.
2. Remover o CTA destacado Novo pedido e sua orientação permanente da entrada. Conservar Novo pedido no menu canônico para configurar canal, modalidade e cliente identificado, preservando os fluxos de Delivery e os controles financeiros.
3. Não criar pedidos só por abrir o PDV, focar, pesquisar ou selecionar produto. No primeiro Adicionar, abrir com o consumidor final, origem Balcão e modalidade Consumo no local já existentes, e incluir os itens na mesma transação. Preço/configuração inválidos revertem a abertura; mesma operação repetida não duplica pedido nem itens. Falhas preservam seleção e quantidade.
4. Busca, quantidade/Adicionar, cupom e total seguem DEC446, dia/noite. Sem confirmação ou cancelamento para pedido inexistente. Itens enviados, histórico, classificações por setor, cancelamento e recebimento conservam as regras existentes.
5. Leitor que emula teclado usa códigos já cadastrados e Enter no controle existente. Não inventar mapeamento EAN, novo leitor por câmera ou lançamento automático que substitua a confirmação Adicionar da DEC446.
6. A autorização pendente do print é um aviso global; este ajuste não altera seu registro, permissões, histórico ou decisão financeira. Não apagar solicitações para limpar a tela de entrada.
7. Atualizar preview isolado com componentes reais e escritas reais bloqueadas. Registrar baseline antes das edições funcionais; executar guard:all. Sem staging, commit, push, migração ou operação de pedido real.
