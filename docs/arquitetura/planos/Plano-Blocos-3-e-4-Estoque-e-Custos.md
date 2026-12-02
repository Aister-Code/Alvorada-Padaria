# Blocos 3 e 4 — Estoque, Inventário e Custos

Requisitos aprovados na DEC-CATALOGO-710 para execução após o Lote 2B. A ficha técnica mínima integra o Bloco 3 para permitir a baixa por venda. O cálculo financeiro completo fica no Bloco 4.

## Bloco 3 — Estoque e inventário

- Fracionar perecíveis, como alface, tomate e frios, na unidade de consumo da ficha técnica. Registrar quantidade bruta, quantidade aproveitável, rendimento do lote e perda.
- No fechamento diário, apresentar um checklist rápido por unidade para registrar **sobra aproveitável**, com destino e quantidade, ou **descarte/perda**, com motivo e responsável.
- Incluir sachês e embalagens na composição por pedido. Consumir o evento de venda confirmado pela unidade, com ID estável por item. A repetição de um evento deve resultar na mesma baixa.
- Sugerir inventário semanal, com periodicidade personalizável pela gerência. Registrar contagem, saldo de referência e divergência antes do ajuste de estoque.

## Bloco 4 — Ficha técnica e custos de fabricação

- Calcular o custo variável unitário a partir do rendimento da ficha técnica, das perdas e do consumo de sachês e embalagens. Conferir a composição para contabilizar cada perda uma única vez.
- Somar o rateio dos custos fixos ao custo variável para chegar ao custo real unitário. Registrar o período, a base de rateio e a quantidade de referência para reproduzir o cálculo.
- Exibir na Gestão os componentes do custo e as respectivas fontes. Validar com um item fracionado, uma sobra reaproveitável, um descarte e um pedido com sachês e embalagem.

## Bloco 4 — Gestão e resultados

Escopo aprovado na DEC-ERP-714.

### Lucro líquido por setor

- Apurar Padaria, Lanchonete, Pizzaria e Conveniência por unidade e período. Usar vendas confirmadas com identificação de setor no item. Em pedido com itens de setores distintos, atribuir a receita pelos itens e os ajustes comuns pelo critério de rateio registrado.
- Exibir faturamento, descontos, devoluções, receita líquida, custos variáveis, custos fixos atribuídos e lucro líquido. Comissões calculadas, taxas e tributos entram conforme a regra de apuração aprovada e com fontes rastreáveis.
- Calcular lucro líquido deduzindo os custos, despesas e encargos aplicáveis da receita líquida. Apresentar a origem dos valores e a base de rateio. Classificar cada despesa uma única vez, inclusive quando já integra o custo variável ou o rateio fixo.
- Sinalizar custos ou classificações faltantes na apuração. A conciliação deve explicar como a soma dos resultados por setor chega ao consolidado da unidade.

### Comparativo entre períodos

- Comparar duas janelas selecionadas com os mesmos filtros de unidade, setor e critérios de apuração. Usar o calendário operacional da unidade e indicar quando o período atual está parcial.
- Exibir variação em reais e percentual de faturamento, receita líquida, custos fixos e variáveis e lucro líquido. Quando a base for zero, manter a diferença em reais e indicar a ausência de base percentual.
- Permitir abrir a composição dos números, incluindo estornos, mudanças na classificação e rateios que afetem a comparação.

### Comissionamento por colaborador ou setor

- Cadastrar regras versionadas por unidade com vigência, beneficiário ou setor, base de cálculo, percentual ou valor fixo e condições de elegibilidade. Para comissão por setor, registrar o critério de distribuição entre colaboradores.
- Apurar sobre a venda confirmada conforme a regra aplicável, com rastreabilidade até pedido, item, colaborador e setor. Definir a precedência quando as regras de colaborador e setor coincidirem e a forma de ajuste para devolução ou cancelamento.
- Garantir que o reprocessamento preserve a mesma apuração. Registrar autoria, justificativa e efeito de ajustes, com histórico para aprovação e pagamento da comissão.

### Critérios de aceite

- Conferir um pedido misto de dois setores com desconto e devolução parcial, conciliando o total da unidade com a soma dos setores.
- Comparar dois períodos com os mesmos filtros, incluindo período parcial e cenário com base zero.
- Conferir regra individual, regra por setor e regras simultâneas. Confirmar que repetição do evento e devolução preservam a trilha da comissão.
