# Validação — DEC-CATALOGO-527

## Resultado funcional

O Delivery recebido do catálogo e o criado pelo PDV enviam itens para preparo sem antecipar a conferência final. O caminho nativo usa o mesmo registro por item, autor, setor e instante já usado no presencial. A conferência continua exigindo preparo concluído; a liberação conserva conferente, versão e entregador autorizado. Impressão e recebimentos não alteram essas etapas.

A ficha usa os componentes compartilhados do Balcão. A impressão térmica mantém os dados de receita, separa os postos cadastrados e destaca cliente, produto, quantidade, retiradas, adicionais e observação. O lote técnico fica fora do papel. Não houve cadastro de preços, opções, responsáveis ou prazos na base real.

## Verificações

- 571 testes relevantes aprovados em 19 arquivos. O relatório agregado escolhe o resultado mais recente de cada arquivo; tentativas anteriores com expectativas de layout substituído e transportes incompletos permanecem nas evidências, sem serem contadas como resultados atuais.
- 26 testes nativos do agente/layout aprovados: fila, idempotência, resultado incerto, recibos parciais, segurança e impressão por posto em fonte grande.
- ESLint dos arquivos de código alterados, sem erros ou avisos.
- `npm run guard:all`: contrato, decisões, baseline, escopo, protegidos, staging, origem do catálogo e primitivas canônicas aprovados.
- Tipagem global executada: permanecem 17 erros anteriores, restritos a testes de CounterOrderPayment, finance, ItemPaymentSelector, OrderChangeReview e OrderChanges. Nenhum erro nos arquivos funcionais alterados; essas pendências sem relação foram preservadas.
- Deploy das funções somente no backend local `http://127.0.0.1:3210`, sem codegen e sem alteração de dados. Nenhum deploy externo, commit, staging ou push Git.
- Acesso de rede local validado em seis rotas HTTPS com o certificado da CA local e validação obrigatória da identidade `padaria.local`. Endpoint do backend exige acesso e rejeita credencial inválida.

## Conferência visual interativa

Convex em memória, isolado dos pedidos reais:

- Mobile dia: quatro itens no Delivery, Recebidos 1 → 0 e Em preparo 0 → 1 depois do envio; produção automática em quatro trechos, sem conferência antecipada. Parcial de R$ 50,00 preservado.
- Conclusão do preparo: Em preparo 1 → 0, Prontos 0 → 1. CTA Conferir pedido; depois de confirmar, Escolher entregador, sem liberar automaticamente nem alterar o saldo.
- Desktop noite: ficha em Prontos, itens em linhas, menu único, financeiro parcial e conferência própria.
- Menu de impressão no mobile: Produção por posto, Pedido para conferência, Recibo de pagamento e Imprimir ambos, com carregamento e acesso existentes.
- Papel produzido pelo mesmo `thermalLayout` do agente: cliente antes do código; postos Tradicionais, Artesanais, Pizzas e Separação, partes 1/4 a 4/4; produto/quantidade 18 pt, sabores/cliente 16 pt e opções 14 pt, guias de corte e referência de reunião na expedição.

## Evidências e limites

Pasta externa da conversa: `qa-delivery-527` no diretório de visualizações deste chat. Contém relatórios JSON, logs, screenshots, HTML da proposta, controles anteriores e manifesto da linha de base. `tests-aggregate.json` consolida os testes; `lan-health.json` registra o acesso local; `deploy-local.log` registra o backend local. A baseline preserva os hashes anteriores e a árvore já suja da DEC526.

A Elgin real não foi instalada nem acionada. Driver, nome da impressora no Windows, escala de 100%, margens de 72 mm, acentos, alimentação e corte devem ser homologados na empresa seguindo `scripts/printing/README.md`. O agente confirma envio ao spooler, sem afirmar que o papel saiu. Impressão automática permanece optativa e desligada por padrão.
