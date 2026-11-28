# DEC-CATALOGO-498 — restaurar composição canônica ao editar item

Fonte humana: “ao clicar em editar item a tela esta desconfigurada, o q houve?” e screenshot C:/Users/aiste/AppData/Local/Temp/codex-clipboard-95a27729-8423-4dd0-b1bd-4f77bce6a8bc.jpg. Reprodução em sessão 497: Preço unitário e Excluir item entre cabeçalho e imagem.

Restauração das aprovações vigentes: DEC462 exige CatalogItemRemove no slot do cabeçalho e editor do cardápio; DEC478 permite preço individual autorizado, preservando automático/manual; DEC483 exige excluir dentro da edição com autorização, revisão, motivo do último item, conflito e histórico. Padrão humano verificável: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-f3112623-77c4-443b-b3ba-470eced9e3a3.jpg e C:/Users/aiste/AppData/Local/Temp/codex-clipboard-38441da9-d059-495e-b7e7-4fb04286f22c.jpg. Não há proposta nova.

- OrderChanges usa CatalogItemRemove em editHeaderActions, com callback/elegibilidade existentes. Menu do pedido continua na revisão geral. Preço automático permanece no rodapé sem campo somente leitura redundante; preço manual permitido continua acessível na edição individual.
- PizzaBuilder hospeda ações comerciais no corpo rolável abaixo da identificação/imagem, como ProductSheet. Preservar imagem, metades, personalizações, nota, quantidade, Salvar alterações/Ajuda e suas proporções/tipografia/cores.
- Abrangência pelo OrderChangeEditor compartilhado: Balcão, Mesas/comandas, Delivery/Atendimento, Encomendas e entradas de Produção/Caixa/Financeiro/Expedição onde já autorizadas. Editor simples/legado mantém compatibilidade. PDV e consumo de Mesa já canônicos ficam preservados.
- Remoção permanece em revisão; motivo do último item, autorização, conflito e falha não perdem suas proteções. Sem alterações de backend ou pedidos reais.
- Baseline do repositório sujo antes de editar; testes focados de preço automático/manual e remoção, posição de campos em pizza simples/dupla; mobile/desk dia/noite isolados; tipos, lint/formato e npm run guard:all. Verificar HTTPS local com certificado validado. Sem staging, commit ou push.
