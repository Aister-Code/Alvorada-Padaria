# DEC-CATALOGO-275 — Produção móvel por postos

Status: approved_later. Fonte: conversa humana desta tarefa em 06/10/2026.

## Pedido e aprovação verificáveis

O usuário solicitou tela de produção no celular em suporte ou bancada, com chapeiro tradicional, chapeiro artesanal e pizzaiola; ênfase no produto e nome do cliente, dois itens por vez, alternativa de quatro, lupa e navegação como stories. Separação por Caixa ou garçom conforme marcação do gerente.

Respostas humanas literais:
- “o montador faz caldos e sucos, mas pode acumular funcoes tbm”
- Porções: “Montador”
- Agrupar produtos iguais: “Sim, um card com quantidade quando forem iguais”
- Aprovação da implementação: “pode implementar conforme vc sugeriu”

## Proposta aprovada para execução

1. Postos Tradicionais, Artesanais, Pizzas e Montador; Separação para itens fora de produção. Gerente atribui colaboradores e permite acumular funções, sem mudar o perfil base.
2. Tradicionais e Artesanais usam a subcategoria cadastrada em Lanches; Pizzas incluem doces e salgadas. Montador recebe porções, caldos e sucos. Separação recebe padaria, bebidas prontas e conveniência. Não classificar pelo nome nem modificar receitas históricas.
3. Fila única por posto com Cardápio/Delivery, Balcão e Mesas, em ordem de entrada no preparo. Exibir produto, quantidade, nome do cliente, pedido, origem e espera; não expor telefone, endereço, CPF ou valores na cozinha.
4. Dois cards grandes empilhados por padrão; alternativa de quatro em grade. Retiradas, adicionais, observações, tamanho, borda e metades preservados; lupa mostra receita inteira na área útil, voltando à posição anterior.
5. Deslizamento lateral manual, botões anterior/próximo e indicador de posição. Entradas novas atualizam fila sem deslocar automaticamente o item lido. Nenhum gesto muda o preparo.
6. Reutilizar ações auditáveis por item e controle de versão existentes. Cardápio: iniciar/concluir. Presencial: começa ao envio do atendente e mantém conclusão por item. Confirmação visual após servidor, sem enfileirar ações offline.
7. Agrupar quantidades somente dentro do mesmo pedido com produto e personalização idênticos. Personalizações distintas continuam separadas.
8. DNA oliva/branco/laranja e componentes canônicos; modo de leitura para bancada, controles amplos e estado da conexão.
9. Preservar pedidos, configurações, dados, demais unidades e contas atuais. Sem criar colaboradores, vínculos automáticos, venda nova, staging, commit, push ou publicação online.

## Bases locais

- DEC-CATALOGO-229: autorização operacional e usuários.
- DEC-CATALOGO-254: preparo e separação por item.
- DEC-CATALOGO-268: cestinhas pelo acesso Separação.
- DEC-CATALOGO-273: proprietários nas duas unidades.
- DEC-CATALOGO-274: conclusão financeira separada do atendimento.
- convex/catalog/alvoradaCatalogData.ts: categorias e subcategorias reais.

## Dependências canônicas e verificação

A composição reutiliza OrderItemCard. Receita embutida sem cabeçalho/moldura adicionais evita repetir o produto no card do posto; o padrão dos demais consumidores permanece igual. O teste de aceite é atualizado para verificar o posto congelado adicional. Contrato ampliado antes desses dois arquivos, preservando baseline inicial e hashes anteriores em Temp/alvorada-275-before. Guards da primeira fase passaram antes da ampliação.

Metadado real confirmado: convex/catalog/alvoradaCatalogData.ts linhas 371, 380 e 389 usam “Hambúrgueres Artesanais”; o posto visível continua “Artesanais”. Produtos anteriores sem posto congelado usam somente essa classificação cadastral para o encaminhamento, preservando a receita enviada.

Na leitura rápida, escolhas e observações aparecem antes da receita original; a lupa mantém a composição completa. O modo bancada recolhe a navegação para ampliar a área útil; abrir a lupa também recolhe essa navegação e voltar restaura a posição. Separação de produtos segue restrita a Atendente/Caixa e gerente/proprietários; Produção pode acumular os quatro postos de cozinha.
