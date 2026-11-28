# DEC-CATALOGO-242 — Etapa 5.4: sacola completa no servidor

## Fonte verificável na conversa

Usuário: **“perfeito, pode ir pra etapa 5.4”**. O plano aprovado define: “mapear as escolhas do catálogo, validar disponibilidade/opções/personalizações, calcular preços e totais e preservar uma cópia das condições revisadas. Divergência relevante retorna para revisão, sem alterar o combinado silenciosamente.”

Definição apresentada: **permitir os produtos ativos, respeitando qualquer bloqueio cadastrado pelo gerente**, inclusive quando ainda não houver configuração específica da Matriz. Resposta literal: **“faça de acordo com sua sugestao, e os produtos pendentes mantenha nas observacoes para o gerente decidir assim que implementar o ssistema, tudo bem?”**.

## Recorte

Validar exclusivamente a sacola do contexto privado da Matriz: produto/categoria ativos, bloqueio por unidade, preço confirmado, variante/tamanho/volume, quantidade, upgrade/borda, sabores compatíveis, limites de complementos, retiradas e adicionais por metade/pizza inteira, observação. Ausência de vínculo de disponibilidade permite produto ativo; vínculo ativo indisponível/temporariamente indisponível bloqueia. Vínculos inativos não liberam ou bloqueiam produtos; múltiplos vínculos ativos conflitantes exigem revisão. Preço pendente, escolha desconhecida ou demonstração não homologada nunca vira preço zero, ingrediente descartado ou autorização de venda.

Reutilizar regras verificáveis de helpers.ts, dados de alvoradaCatalogData.ts, ProductSheet.tsx e PizzaBuilder.tsx: média das pizzas arredondada a R$ 0,50, retiradas gratuitas por padrão e redução gerencial apenas quando realmente configurada, adicionais escopados, upgrades vinculados. Sem mudar preços, ingredientes, disponibilidade ou vínculos comerciais do banco para adequá-los à interface. Contratos legados e dados da Filial preservados.

Snapshot novo independente do carrinho v1, que não comporta todas as metades: nomes/composição, IDs e chaves, escolhas e preços reais, quantidade, regras e versão sem credencial/CPF. Cotação privada idempotente, confirmada apenas contra as condições exibidas; recalcular na verificação futura de envio e conservar o registro anterior imutável. Reutilizar Continuar/Editar; divergência “Sacola atualizada. Confira os itens e o total e continue.”; escolha indisponível “Revise os itens da sacola antes de continuar.”; falha conserva escolhas e usa a copy já aprovada “Não foi possível salvar. Tente novamente.”. Sem CTA intermediário ou nova variante visual.

Observações privadas do gerente no Centro de Atenção, usando seção/cartões/controles existentes: produtos sem vínculo de disponibilidade específico, pendências de preço, opção, complemento, upgrade ou configuração vinculados. Consulta paginada e reativa ao cadastro real, sem criação de liberação automática, sem remoção artificial da pendência ou edição comercial não aprovada. Copy funcional “Observações do catálogo” e “Disponibilidade da Matriz pendente de conferência.”.

Enviar pedido continua desabilitado. Solicitação/protocolo são 5.5, resultado/envio 5.6 e aceite/preparo em etapa posterior; não criar pedidos, vendas ou recebimentos. Ativar somente backend dos previews locais depois das validações.

## Preservação

Contrato .codex/current-task.yaml e linha de base congelada .codex/worktree-baseline.json; cópia anterior e hashes em %TEMP%/alvorada-bag242-before.json. Preservar decisões, schema existente, classes/estilos, imagens, configurações, HEAD/branch/staging e todos os arquivos protegidos. Executar testes sem dados reais, build, lint e guard:all; comparar dados e pacote local antes/depois. Sem staging, commit ou push.
