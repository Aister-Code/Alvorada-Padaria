# DEC-CATALOGO-468 — pedidos vazios são rascunhos

Status: approved_later.

Aprovação direta nesta conversa: “implemente esse ajuste: pedidos sem itens devem ficar como rascunho, fora da lista e do contador de pedidos abertos, preservando o histórico. verifique todos os elegíveis e mostre no mobile”.

Evidência enviada: [pedido #000025, zero itens](468-antes.jpg), cópia de `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-f670f85d-d758-4b0e-a666-416ad2399bac.jpg`.

## Regra e escopo

- Um pedido ainda editável (`aberto` ou `reaberto`), ativo e sem itens ativos com quantidade positiva de sua própria unidade é classificado como rascunho. O valor total não substitui a verificação de itens: um produto gratuito é um item válido e um total legado não prova consumo.
- A classificação é derivada da fonte de itens, sem excluir nem cancelar registros, consumir novos números, alterar eventos ou migrar o status persistido usado pelos contratos de edição. Vale para pedidos existentes e novos. Ao adicionar um item válido, volta automaticamente à fila correspondente.
- A lista agregada do Balcão, as listas de abertos por setor, o resumo gerencial, os indicadores/avisos derivados das filas e a consulta legada de abertos devem concordar. O Delivery originado no PDV recebe a mesma classificação. Pedidos de mesa vazios não contam como pedidos abertos; ocupação de mesa, comanda, rodada e fechamento sem consumo conservam suas regras.
- Os rascunhos de Balcão/Mesas continuam consultáveis no Histórico existente, identificados como **Rascunho**, com número, cliente, itens cancelados e eventos preservados. Não criar novo painel ou variante visual. Detalhes continuam autorizados por sessão/unidade.
- Pedidos pagos, cancelados ou já encaminhados não voltam a rascunho por ausência de itens. Não ocultar movimentações financeiras, apagar histórico ou automatizar cancelamento. Catálogo e encomendas já exigem itens nos seus contratos de entrada; verificar essas fronteiras sem modificar seus fluxos comerciais.
- Preservar cursores, pesquisa, autorização, isolamento de unidade, edição, idempotência, callbacks e temas. Reutilizar fila, card, seletor e histórico canônicos.
- Mostrar componentes reais no mobile com dados locais verificáveis e escritas de atendimento real bloqueadas. Testar vazio inicial, retirada do último item, inclusão posterior, itens cancelados, outra unidade, produto gratuito, histórico e contadores coincidentes.

Fontes complementares: DEC-CATALOGO-447 e 448 (primeiro item e cliente sem abertura vazia), DEC-CATALOGO-362 (etapas factuais), DEC-CATALOGO-434 (Delivery do PDV no setor correto) e DEC-CATALOGO-443 (fechamento sem consumo de Mesas).
