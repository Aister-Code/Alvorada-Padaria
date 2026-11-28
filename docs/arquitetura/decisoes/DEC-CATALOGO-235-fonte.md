# DEC-CATALOGO-235 — Frete por cliente e endereços neste navegador

Status: approved_later. Fonte: conversa local de 2026-10-04.

## Regra confirmada

Complemento literal do usuário à definição da DEC-CATALOGO-234:

> qndo o cliente informar linha chacar e etc... cobrar 5.00, para todos os endereços do cliente, mas editavel pelo gerente.
> pode seguir para o proximo passo

A definição anterior citava Linha, Chácara, Lote, BR ou RO, rua/avenida por R$ 3,00 e marcação gerencial que passa os próximos pedidos a R$ 5,00. O complemento confirma R$ 5,00 já no primeiro endereço com essas identificações, aplicado ao cliente inteiro, incluindo os demais endereços. O gerente poderá editar a condição; a alteração não reajusta pedidos já recebidos.

## Dados no mesmo aparelho

Pergunta enviada neste checkpoint:

> Para salvar os endereços e a condição rural com segurança, podemos começar vinculando o cadastro ao mesmo aparelho/navegador até o cliente sair ou apagar os dados, sem recuperar cadastros antigos em outro aparelho apenas pelo telefone?

Resposta literal:

> Sim, começar com os dados no mesmo aparelho/navegador.

## Recorte executável do checkpoint

Aplicar a regra no rascunho local de fechamento e salvar seus endereços, seleção e condição rural neste navegador. Reutilizar as telas e os controles existentes. Endereço salvo com identificação rural estabelece a condição para todos os endereços desse contexto; editar o texto posteriormente não desmarca a condição. Cancelar um endereço não salvo não a estabelece. Retirada tem frete zero e conserva os endereços e a condição.

Ler as identificações como palavras próprias do campo Endereço, com normalização de acentos/maiúsculas e suporte a BR/RO com número de rodovia. Não classificar por substring de Loteamento, Brasil ou Roberto, nem pelo complemento/ponto de referência. Não adicionar mapas, faixas em quilômetros ou variantes visuais. Mostrar o frete na revisão existente, somar em centavos ao subtotal e validar o troco com esse total.

Persistência local não é autenticação para dados do servidor. Não consultar clientes por telefone nem vincular cadastro preexistente. Não gravar pagamento, pedido, venda ou liberar produção. O envio continua indisponível até os checkpoints de validação e gravação confiável.

A edição gerencial e a cotação autoritativa serão conectadas no checkpoint de contexto do servidor; não apresentar um controle local como alteração auditável de cliente. O cadastro inicial de nome/celular permanece independente, sem sobrescrever seus dados ao editar o fechamento. Não persistir endereço incompleto ainda em edição nem preferência de pagamento como recebimento.

## Evidências e preservação

- `src/pages/catalog/_components/CheckoutCustomerStep.tsx`: endereço salvo, múltiplos destinos, edição e cancelamento existentes.
- `src/pages/catalog/_components/checkoutPayment.ts` e `CheckoutReviewSummary.tsx`: cálculo em centavos, validação de troco e revisão existentes.
- `src/pages/catalog/page.tsx`, `handleVisitorContactSave`: mensagem já existente para falha de armazenamento — “Não foi possível salvar neste navegador. Tente novamente.” Reutilizar sem criar copy nova.
- `Fechamento-Etapa-3-Acessos-e-Permissoes.md`, seções 4/5: contexto próprio antes de consultas privadas e autorização gerencial no servidor.
- `%TEMP%/alvorada-checkout235-before.json`: seis artefatos da DEC-CATALOGO-234 verificados antes da tarefa; arquivos protegidos, fontes anteriores, HEAD, branch e staging preservados.

O recorte entrega persistência local e cálculo de revisão. Não equivale à conclusão integral de 5.2/5.3 nem à ativação do envio, da edição gerencial ou da recuperação em outro aparelho.
