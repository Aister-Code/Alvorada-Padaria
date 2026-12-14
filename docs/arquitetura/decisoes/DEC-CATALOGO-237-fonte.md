# DEC-CATALOGO-237 — Base privada do contexto do cliente

Status: approved_later. Fonte: conversa local de 2026-10-04.

Após a DEC-CATALOGO-236, o usuário respondeu:

> excelente, proximo passo

A resposta aprova o rótulo Entrega e autoriza o próximo checkpoint do checklist. A etapa 5 exige contexto próprio antes de consultar/gravar dados privados ou conectar a condição gerencial. A resposta da DEC-CATALOGO-235 autorizou dados no mesmo aparelho/navegador até sair ou apagar os dados, sem recuperar cadastros de outro aparelho apenas pelo telefone.

## Checkpoint 5.2B — implementação da base, antes da conexão da interface

Construir contexto próprio validado no servidor por credencial aleatória do navegador. Gerar 32 bytes com Web Crypto no aparelho, salvar a credencial em chave privada própria antes da futura criação do contexto e armazenar somente seu digest SHA-256 no servidor. Não usar nome/telefone/ID isolado como autorização, nem colocar credencial em URL, compartilhamento, auditoria, mensagem ou logs explícitos.

Contexto fica na Matriz, definida no servidor; o navegador não fornece unidade, perfil, operador ou ID de cliente para escolher outro registro. Vínculo por aparelho/navegador permanece até revogação/saída ou perda dos dados locais, conforme a aprovação anterior, sem introduzir prazo fictício. Implementar revogação idempotente; a mesma credencial revogada não reabre o contexto. Em outro navegador sem a credencial, novo contexto não recupera nem funde cadastro pelo telefone.

Reutilizar o formato aprovado de endereço do fechamento, com IDs estáveis, número ou Sem número, bairro/localidade, complemento e referência. Não criar cidade/UF/CEP fictícios para adaptar o schema legado. Contato e endereços ficam no novo contexto privado, sem inserir/fundir clientes operacionais preexistentes nesta etapa. A integração operacional e a associação legítima serão feitas no envio/aceite; os endpoints legados não ganham acesso aos dados desse contexto.

Permitir criar/reabrir, consultar, salvar e revogar somente o próprio contexto. Normalizar campos já exigidos, validar seleção/IDs, calcular condição rural no servidor com a regra aprovada e impedir que o cliente a diminua editando campos locais. A condição rural local prévia pode ser importada apenas na primeira criação, elevando a condição; salvamentos posteriores não aceitam edição direta da taxa/condição.

Versão protege contra sobrescrita por uma edição antiga. Repetição do mesmo salvamento não duplica o evento; payload diferente com versão antiga é recusado. Cada mudança efetiva registra antes/depois, contexto autor, unidade, ação, versão e horário do servidor, sem credencial/digest. Respostas incluem somente contato/endereços/condição/versão do próprio contexto; nenhum PIN, operador, hash, evento interno ou dado de outro cliente.

## Fontes verificáveis

- `Fechamento-Etapa-2-Contratos-e-Estados.md`, seções 1/3/9: Matriz, cliente/endereço, compatibilidade, versão e auditoria.
- `Fechamento-Etapa-3-Acessos-e-Permissoes.md`, seções 1/4/8: credencial própria, sem busca por telefone, unidade do servidor e ator real.
- `DEC-CATALOGO-235-fonte.md`: regra de entrega por cliente e aprovação do vínculo por aparelho/navegador.
- `%TEMP%/alvorada-checkout237-unit-evidence.json`: consulta somente de leitura; quatro operadores; metadados de unidades `matriz` em três vínculos e `filial-1` em um. Nenhum nome, PIN, hash ou cadastro de cliente é registrado na evidência. A tabela de disponibilidade ainda não tem registros; não inventar disponibilidade por unidade.
- `convex/schema.ts`: endereços legados exigem cidade/UF/CEP; evitar adaptação fictícia ou migração nesta tarefa.
- [Documentação oficial do runtime Convex](https://docs.convex.dev/functions/runtimes): Web Crypto suportado; digest no servidor, geração aleatória no navegador.

## Limites deste recorte

Testar o novo schema e endpoints em banco isolado de testes, gerar tipos pela ferramenta oficial em modo de geração sem deploy e executar build/guards. Não publicar/deployar os endpoints, criar dados no banco remoto nem conectar botões da interface nesta entrega da base. Catálogo, checkout, rótulo Entrega, endereços locais e regras visuais permanecem byte a byte preservados.

Mensagem de falha da futura conexão foi perguntada ao usuário; a pergunta não é aprovação de copy. A edição pelo gerente exige seu contexto autenticado e continua no checkpoint correspondente. Este recorte não cria solicitação, pedido operacional, pagamento, venda ou liberação de preparo, nem ativa Enviar pedido.

Contrato e preservação: `%TEMP%/alvorada-checkout237-before.json`, seis artefatos da DEC-CATALOGO-236 verificados, HEAD/branch/staging e hashes antes das alterações.
