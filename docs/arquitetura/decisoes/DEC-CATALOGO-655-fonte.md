# DEC-CATALOGO-655 — Conferência da gaveta e comparativo de vendas no Caixa

Status: approved_later. Aprovação explícita na conversa local em 21/11/2026.

> sim, autorizo a DEC-CATALOGO-655 e a atualização do contrato. implemente como no último Visualize só no Caixa, com saldo esperado na gaveta, destino do Pix e dos repasses de cartão e relatórios por turno e período. atualize pelo mesmo atalho do Redmi.

- Referência visual aprovada: `C:/Users/aiste/.codex/visualizations/2026/11/19/01a1f3a6-1501-7722-8f84-478697b8b26b/caixa-conferencia-e-comparativo-de-vendas.html`. A tela inicial do Caixa apresenta lançamentos de **Dia inteiro** e **Turno atual**, com um único saldo esperado em dinheiro depois da lista. Relatórios, fechamento e extrato por data e destino ficam no menu.
- DEC-CATALOGO-603 continua regendo contagem, custódia, transferência do fechamento e permissões. O dia usa os registros reais da unidade conforme o acesso, e o saldo da gaveta vem do turno sob responsabilidade, sem somar fundos sucessivos.
- DEC-CATALOGO-628 e DEC-CATALOGO-629 regem os snapshots de Pix e adquirente. Pix histórico sem snapshot e cartão sem adquirente ficam para conferência. Repasse comprovado exige registro manual pelo gerente no Caixa, vinculado à origem, com conta bancária, valor, data e referência. O comprovante adiciona uma linha própria, não constitui venda nem movimenta dinheiro físico. Sem integração bancária automática.
- Relatórios comparam vendas reconhecidas por turno, por data e pela média do dia da semana. Separar registros sem turno e manter ajustes de venda dentro da origem contábil. Não somar suprimentos, repasses ou transferências a vendas.
- Escopo: Caixa da Matriz e consultas/armazenamento específicos que o alimentam. Filas, pagamentos e fechamento canônicos são preservados. O atalho continua em `https://padaria.local:5173/`.
