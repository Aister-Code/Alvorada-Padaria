# DEC-CATALOGO-531 — Preparo em papel e conferência por item

Status: approved_later. Fonte: conversa humana de 01/11/2026; aprovação “implemente, excelente”, seguida de “Autorizar contrato e baseline da DEC531”. Transcrição preservada em `qa-preparo-conferencia-531/aprovacao.md`, na pasta externa desta conversa.

Referência visual aprovada: `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/preparo-conferencia-por-itens.html`.

1. O envio efetivo ao preparo inicia a etapa e o tempo dos novos itens, sem clique do preparador nem dependência da impressão. Manter a impressão física por posto da DEC527. Não reiniciar o tempo dos itens existentes ao adicionar outros.
2. Mostrar preparador factual, nome e ID, em controle clicável por item; permitir trocar entre colaboradores cadastrados e elegíveis ao posto/unidade. Sem identidade inventada; se não houver responsável inequívoco, mostrar A definir. Preservar a separação entre produtor e pessoa que confere.
3. Quem aceita/acompanha confirma fisicamente os prontos com o quadradinho canônico. Os itens sem preparo podem ser separados no atendimento ou deixados ao entregador. O envio para entrega exige todos os itens de preparo conferidos e os demais separados ou explicitamente atribuídos ao entregador.
4. Aguardar recebedor/conferente autorizado; conferir itens e personalizações, com checklist quadrado também para separar itens delegados. Não liberar nem permitir saída enquanto houver item obrigatório pendente. Não marcar Entregue por concluir preparo ou conferência.
5. Aplicar a base comum ao Delivery (catálogo e PDV), Balcão, Mesas/rodadas e Encomendas enviadas ao preparo, mantendo retirada, serviço ou entrega conforme a modalidade. Preservar controle de acesso por sessão/unidade/função e titularidade do entregador, concorrência, idempotência, auditoria e histórico mais recente primeiro.
6. Preservar pagamento, troco, personalizações, correções, cancelamentos e impressão. Alterações do conteúdo invalidam a conferência afetada; retorno físico ao preparo exige nova verificação. Não migrar fatos antigos para concluído por inferência.

Esta decisão substitui apenas a necessidade de iniciar manualmente o preparo nos fluxos enviados e a interação de conclusão física nesses fluxos. As demais regras das DEC527/528/530 permanecem.

## Complemento humano aprovado — equipe e roteamento

Autorizações complementares registradas nesta conversa: ampliação restrita dos contratos/postos e respectivos testes; integração em schema, preparo presencial, checklist, modelos de preparo/impressão e esta fonte; configuração auditada dos IDs 002–013; e autorização explícita posterior somente para `convex/operations/changes.ts`. Inclusões confirmadas de encomenda, inclusive Delivery, usam o mesmo envio canônico e o posto Padaria quando aplicável. Nenhuma inclusão ainda não confirmada inicia preparo.

O recebimento pelo entregador designado registra os mesmos fatos canônicos de conferência e recebimento, sem pedir uma segunda confirmação global nem registrar entrega ao cliente. A lista e o contador de Prontos usam o mesmo snapshot autorizado de pedidos visíveis. Retornos físicos conservam seu protocolo anterior e invalidam as conferências afetadas.

Tradicionais: Jailson 002, preservando o perfil de proprietário existente. Artesanais: Operador 01, 003. Pizzas: Operador 02, 004. Padaria: Padeiro 01, 005, somente encomendas de padaria. Caldos e porções passam de Montador a Tradicionais; o identificador legado permanece apenas para preservar histórico. Entregador 01, 006; Entregador 02, 007; Caixa 01, 008; Caixa 02, 009. Na sequência solicitada: Garçom 01, 010; Garçom 02, 011; Atendente 01, 012; Atendente 02, 013. Senha inicial fornecida explicitamente na conversa, sem transcrição nesta documentação. Reconfigurar os cadastros fictícios desses IDs com auditoria, revogar sessões afetadas, preservar proprietários e demais cadastros. Postos por item usam esses padrões explícitos e permitem substituição por colaborador elegível.
