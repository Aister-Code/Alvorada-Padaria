# DEC-CATALOGO-477 — controles leves da ficha do Balcão

Pedido humano: “o chevron nao precisa de caixa, pra termos uma tela mais clean. se diminuirmos a caixa do menu tres pontos, fica confortavel para o clique?”

Proposta apresentada: Chevron somente seta, sem fundo e sem contorno, mantendo área de toque invisível de 44 × 44 px. Menu com caixa visível de 36 × 36 px, ícone centralizado e área de toque de 44 × 44 px. A redução é visual; o espaço reservado para toque permanece e evita cliques acidentais próximos.

Aprovação humana: “implemente”. Referência visual verificável: qa-ficha-compacta-476/07-resultado-final-mobile.png em C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da; componentes OrderSummaryCard e OrderActionsMenu atuais; ui/buttonVariants.ts; fontes DEC476 e DEC475.

## Escopo e critérios

- Fichas limpas do Balcão, recolhidas/expandidas e grade/lista: usar o Button canônico ghost transparente para o chevron, sem borda e sem superfície destacada, com foco por teclado mantido e 44px de alvo. Preservar ícone/tamanho, rótulos acessíveis, aria-expanded/controls, busy, expansão, recolhimento e posição na linha de valor existente.
- O menu único do pedido conserva botão real de 44px, ícone de 20px, orientação, rótulos, foco, estados/pendências e ações. Sua superfície contextual passa a 36px centrada, usando variante compartilhada no registro canônico de Button; não criar botão paralelo nem markup local duplicado. Preservar cores contextuais dia/noite. A superfície interna não captura ponteiro e a borda externa do alvo continua acionando o menu.
- Reduzir apenas o menu integrado dessas fichas, sem alterar menus aninhados de edição, Mesas, Recebidos, rascunhos ou controles públicos. Não diminuir área reservada, espaçamentos, fontes, identificação ou valores da DEC476. Não mexer em backend, dados, permissões, histórico, pagamento ou retirada.
- Conferir visualmente dia/noite, superfície 36px, alvo 44px e clique fora da superfície visível; conferir expandir/recolher e o menu canônico. Usar dados isolados em memória, sem escrita em pedidos reais.
- Disponibilizar prévia no desktop e verificar código atualizado em https://padaria.local:5173/, destino habitual do atalho. Preservar manifesto e workers. Sem staging, commit ou push.
