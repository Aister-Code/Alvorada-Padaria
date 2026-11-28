# DEC-CATALOGO-238 — Conexão do fechamento ao contexto privado

Status: approved_later. Fonte: conversa local de 2026-10-04.

Após a conclusão da DEC-CATALOGO-237, o assistente informou: “Próximo checkpoint: 5.2C — conectar o fechamento ao salvamento no servidor, com confirmação e tratamento de falhas.” O usuário respondeu literalmente:

> implemente

## Escopo aprovado

Conectar o fechamento à base de contexto próprio da DEC-CATALOGO-237. Ao abrir, consultar somente o contexto deste navegador, preservando o rascunho em edição e o cadastro inicial independente. Salvar contato/endereço/seleção do fechamento com versão esperada; endereço ainda em edição não é cadastro salvo. Confirmar sucesso somente após resposta de gravação. Falha não fecha editor, não apaga preenchimento e não simula sucesso; repetição com a mesma credencial não duplica cadastro ou evento.

Manter a unidade Matriz do servidor. Não buscar por telefone, não fundir cliente operacional nem enviar IDs de terceiros. Manter condição rural calculada pelo servidor para todos os endereços. Enviar pedido segue indisponível; nenhum pedido, recebimento, pagamento, venda ou preparo é criado por salvar dados.

Impedir operações concorrentes no mesmo fluxo, preservar versão contra outra aba e impedir salvamento automático após conflito. Contexto consultado novamente permite revisar o cadastro atual antes de outra alteração. Credenciais não vão para URL, toast, auditoria ou log explícito. Saída revoga o contexto antes de limpar os dados privados locais; falha de revogação conserva o vínculo e os dados. Preservar sacola e apresentação do catálogo.

Reutilizar controles, dock, formulários, campos e toasts existentes. A confirmação “Dados salvos!” já está aprovada no cadastro inicial. As escolhas de copy foram respondidas explicitamente durante a implementação:

- Falha: “Não foi possível salvar. Tente novamente.”
- Conflito: “Cadastro atualizado em outra aba. Revise seus dados.”

Essas mensagens se aplicam à nova integração privada; o cadastro inicial permanece independente e conserva seu comportamento anterior. Em conflito, a ação canônica “Editar” consulta a versão atual somente após o clique; o preenchimento pendente permanece até essa revisão explícita. A confirmação “Dados salvos!” depende da resposta do servidor, inclusive na seleção de endereço e antes de avançar ao pagamento.

Evidências de implementação: `customerContextClient.ts` mantém a credencial e versão, bloqueia concorrência/conflito e compara a resposta; `useCustomerContext.ts` usa chamadas HTTP diretas sem fila offline e sem logger, revogando antes da limpeza local; `CheckoutCustomerStep.tsx` mantém ID estável para repetir o salvamento do endereço. Testes usam `convex-test` isolado e verificam ausência de clientes operacionais, pedidos e vendas.

## Ativação e limites

Construir e testar a integração completa antes de ativar a base no backend do preview. Confirmar o destino configurado e a compatibilidade da publicação, preservando schema e funções operacionais anteriores. Publicação somente do checkpoint e base anterior, sem migração de clientes ou escrita de pedidos/vendas. Se o destino ou diff não puderem ser verificados, preservar o trabalho local e solicitar a informação necessária antes de ativar.

Manter edição rural gerencial, cotação autoritativa e solicitação idempotente para checkpoints próprios. Não substituir login de colaboradores nem modificar dados da Filial.

## Fontes

- DEC-CATALOGO-237: endpoints, formatos, unidade Matriz, versões e revogação; prova com 231 testes e 1.208 arquivos preservados.
- DEC-CATALOGO-235: dados neste aparelho/navegador até sair ou apagar dados; vários endereços, regra rural e cadastro inicial independente.
- Fechamento-Etapa-5-Envio-Confiavel.md, checkpoint 5.2C: conexão, sucesso real, recuperação de falhas, conflito e saída segura.
- Fechamento-Etapa-3-Acessos-e-Permissoes.md, seção 4: contexto próprio, respostas privadas e ausência de recuperação por telefone.
- src/pages/catalog/page.tsx: superfície da sacola/fechamento, confirmação já aprovada, cadastro inicial e ActionRow Sair existente.
- %TEMP%/alvorada-checkout238-before.json: hashes, prova anterior verificada, HEAD/branch/staging antes da tarefa.

## Resultado verificável

Integração e ativação local concluídas, conforme `Fechamento-Etapa-5-Envio-Confiavel.md`, checkpoint 5.2C. Evidências `%TEMP%/alvorada-checkout238-compatibility.json`, `alvorada-checkout238-preview-evidence.json` e `alvorada-checkout238-preservation.json`: código dos 28 módulos anteriores preservado; 43 hashes de módulos conferidos no backend; desktop/mobile com URLs e mensagens aprovadas; 1.212 arquivos protegidos e classes/estilos da página preservados.

`alvorada-checkout238-environment-restoration.json` registra a restauração por hash exato após a CLI de debug remover a linha de seleção do backend. Nenhuma função foi ativada nessa primeira tentativa. A publicação final em localhost usa a CLI oficial sem regenerar arquivos protegidos nem alterar `.env.local` ou a configuração local. Prova consolidada e validações: `%TEMP%/alvorada-checkout238-proof.json`. Testes de gravação ficam em banco isolado; consultas ao preview e inspeção visual não escreveram cadastro operacional, pedido, pagamento ou venda.
