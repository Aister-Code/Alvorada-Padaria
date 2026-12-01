# DEC-CATALOGO-240 — Clientes, condição rural e cadastro completo

## Fechamento do Bloco 1

O usuário aprovou na conversa os últimos ajustes do cadastro de Clientes e pediu o checkpoint do pacote na branch `feature/m005-caixa`.

- O editor compartilhado por Clientes, PDV e Mesas usa a mesma máscara de telefone dos operadores, com teclado de telefone e suporte a números nacionais de dez ou onze dígitos.
- A tela oferece junto à busca um seletor quando o operador tem mais de uma unidade autorizada. Contas continua seguindo as regras financeiras da Matriz.
- A ficha reúne nome, telefone e situação, com os atalhos Editar, Pedidos e Contas conforme permissões. Pedidos pagina registros do catálogo e de vendas internas vinculados ao cadastro pelo ID na unidade selecionada, incluindo pedidos quitados. A lista ordena os resultados por data e o acesso ao cadastro genérico segue a regra gerencial.

## Fontes de autorização na conversa local

Após a base 5.2D1, o usuário pediu “excelente, pode seguir para o proximo passo”. A proposta 5.2D2 apresentou lista de clientes com busca, Editar, Zona rural, Motivo e Salvar, auditoria e preservação da taxa dos pedidos recebidos. A resposta confirmou: “a escolha do gerente deve prevalecer”.

Complementos literais:

> os cadastros realizados no cardapio devem fazer parte da lista de clientes, casos em que houver mais de um cadastro incompleto no mesmo endereço deixe com uma observacao e encaminha para a area de observacoes a serem resolvidas pelo gerente

> qndo o cliente fizer compra presencial fora do catalogo no balcao ou mesas havera oportunidade para preencher o cadastro completo (mostrar isso como um alerta para o atendente)

> no cadastro da lista de clientes pode preencher automaticamente a cidade - Alvorada do Oeste-RO, CEP 76.930-000 - DEIXANDO APENAS PARA CONFIRMACAO NA HORA DA ATUALIZACAO.

> cadastro completo, além do que ja temos apenas exige o cpf (sendo possivel finalizar sem preenche-lo, com autorizacao do gerente).

> a lista de clientes podera ser expandida futuramente, sem prejuizo do historioco ou truncamentos, mas inicialmente sera iniciada no 00001 e tera como final da lista o 10000 (quando estiver aproximando dos 10000 emitir um alerta a cada novo cadastro e pro gerente autorizar nova remessa de cadastros para mais 10000

> pode fazer os ajustes restantes pendentes que vc citou acima. liste a execucao enumerando, qq duvida to aqui.

Respostas às perguntas deste checkpoint: nome do 00001 **“Consumidor final”**; alertas **“A partir do 09500”**; numeração **“Sequência única no ERP”**. A autorização aplica-se ao cadastro completo; o Express do catálogo e a venda sem identificação por Consumidor final continuam disponíveis.

Revisão literal posterior, que prevalece sobre a largura/limite inicialmente informados: “deixe a numeracao com um zero a menos, tendo como limite 9999 [...] a regra de primeiro cliente obedece um zero a menos e a expansado segue a mesma”. Parâmetros finais: **0001 — Consumidor final**, limite inicial **9999**, alerta desde **9500**, expansão de **10.000** para limite **19999**, sem truncar códigos maiores.

## Recorte executável e preservação

1. Diretório privado único com código numérico estável e identificação interna, largura mínima de quatro dígitos sem truncar códigos maiores. 0001 reservado a Consumidor final. Limite inicial 9999; a partir de limite menos 499 (9500), cada cadastro novo atualiza alerta gerencial. Ampliação de 10.000 somente por gerente autenticado, com motivo, versão e auditoria. Não reciclar números nem modificar históricos.
2. Incorporar contextos salvos do catálogo e clientes operacionais existentes por vínculo explícito, sem unir pessoas por telefone ou endereço. Preservar IDs legados, dados e pedidos; nome/celular inicial exclusivamente local só entra no diretório ao ser realmente salvo no servidor. O catálogo permanece Matriz; dados da Filial são conservados.
3. CPF válido completa o cadastro com os campos já existentes. CPF ausente admite exceção autorizada e auditada pelo gerente. Atendimento pode pedir autorização; não concedê-la por ID/perfil enviado no navegador. CPF não aparece em respostas públicas, snapshots de pedidos nem auditoria em texto integral.
4. Correção rural do gerente prevalece, inclusive quando desmarca endereço identificado por palavra rural, até nova edição gerencial. R$ 3,00 urbano/R$ 5,00 rural para todos os endereços; retirada zero. Não alterar pedido recebido. Cadastro gerencial e cliente usam versões e preservam edição em falha/conflito.
5. Sugerir cidade Alvorada do Oeste, UF RO, CEP 76.930-000 para endereços do catálogo, com confirmação na atualização. Não substituir localidade confirmada nem acrescentar campos à tela pública do catálogo. Complemento e referência seguem opcionais.
6. Coincidência normalizada de endereço completo (logradouro/número/bairro/complemento) entre cadastros incompletos cria observação gerencial; é sinal de conferência, não prova de identidade. Resolver com autoria/motivo, sem fusão automática nem apagar registros. Pendências aparecem no Centro de Atenção e no diretório privado.
7. Lista, edição, seleção por código e alertas presenciais reutilizam Button/Input, controles canônicos e a estrutura existente dos modais de Usuários/Centro de Atenção. Atendente/Caixa/Gerente acessam somente clientes da unidade permitida; Consumidor final é a referência sem dados pessoais compartilhada. Gerente mantém exceções e capacidade. Os rótulos seguem as ações/campos aprovados acima e mensagens de falha/conflito/sucesso da DEC-CATALOGO-238.

Decisão técnica de compatibilidade: manter diretório privado de cadastro vinculado aos contextos e aos IDs legados. A tabela legada `clientes` e seus dados permanecem preservados; ela não passa a servir dados novos do visitante por busca pública de telefone. Vínculo operacional novo é criado somente em atendimento autenticado, sem CPF em snapshots financeiros. A base financeira legada não é declarada integralmente autenticada por este checkpoint.

Fontes complementares: DEC-CATALOGO-235, DEC-CATALOGO-239 e plano de acessos DEC-CATALOGO-227. Componentes existentes em `src/pages/dashboard/usuarios`, `AttentionCenterPanel`, `CatalogChoicePrimitives` e `components/ui` são referência visual verificável. O cadastro demonstrativo do WhatsApp não será tratado como gravação real nem refeito fora deste recorte.

## Validação prevista

Antes: `%TEMP%/alvorada-clients240-before.json` e baseline oficial capturada antes de alterar código. Testar autorização, versões, CPF/exceção, idempotência, códigos/remessas, importação com vínculos, duplicidades e correção rural. Verificar interface/preservação, lint, TypeScript/build e `npm run guard:all`. Somente preview local pode ser ativado após comparação do pacote e conferência das alterações. Bootstrap/importação interna auditada é autorizado pelo pedido de incorporar os cadastros existentes; não fabricar compras ou sessões de operadores reais durante testes. Sem staging, commit ou push.
