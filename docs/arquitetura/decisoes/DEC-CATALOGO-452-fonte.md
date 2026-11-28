# DEC-CATALOGO-452 — Mesas e fichas e Conta aberta enxutas

Aprovação humana nesta conversa em 24/10/2026:

> Aprovado, registre a decisão e implemente primeiro 01 — Mesas e fichas e 02 — Conta aberta, dia e noite. Atualize o preview mobile para eu conferir antes de seguirmos.

## Fontes verificáveis

- `452-proposta-aprovada.html`: cópia integral, sem alterações, de `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/presencial-fluxo-enxuto-mesas.html`. Somente as páginas `Mesas e fichas` e `Conta aberta` e os princípios comuns abaixo estão autorizados nesta execução.
- Prints humanos anteriores à aprovação: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-00b4e757-a107-4a7e-a5c2-6ff9919f5738.jpg` e `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-327432ec-187e-4465-9e22-e0cfcb9b9add.jpg`.
- Proposta textual aprovada: mapa com livres e ocupadas, número da mesa primeiro, filtros por ambiente; tocar em mesa ocupada abre suas fichas; em livre inicia atendimento. Conta aberta com cliente/ficha, quantidade, produto, valor e total; Adicionar itens e Receber conforme acesso; detalhes ao tocar na linha; histórico e acompanhamento no menu vertical. Remover da superfície receitas completas, observação técnica do teste, caixas individuais dos produtos e blocos permanentes de pagamento, entrega e histórico, preservando observações úteis junto ao item.

## Escopo desta implementação

1. **01 — Mesas e fichas:** reaproveitar TableMap e TablesPanel, dados e grupos reais, filtros Salão/Calçada e Todas/Livres/Ocupadas. Mesas ativas livres e ocupadas usam a composição aprovada: identificação em primeiro lugar, situação e quantidade de fichas apenas onde aplicável; total real das contas, respeitando os recebimentos quando a fonte os informa. Uma busca não transforma mesa ocupada em livre. Nenhuma mesa, ficha ou pagamento fictício deve entrar nos dados reais.
2. **Entrada e identidade:** preservar navegação entre mapa, mesa, ficha e atendimento sem mesa/PDV. Abertura usa o cadastro geral Consumidor final existente como padrão e permite selecionar outro cliente sem cadastrar uma identidade fictícia nem exigir identificação pessoal adicional no atendimento elegível. A identificação da ficha usa os identificadores reais existentes, sem criar uma nova numeração persistente.
3. **02 — Conta aberta:** usar apresentação canônica compartilhada pelas contas de Mesas e pelos detalhes equivalentes de Servidos. Mesa em primeiro lugar, identificação secundária uma única vez, itens em linhas sem caixas internas, quantidade/nome/subtotal e observação operacional relevante. Total e ações abaixo dos itens. Receitas, dados de produção, contatos, ferramentas e histórico passam a acesso contextual, mantendo os registros e componentes existentes.
4. **Ações preservadas:** Adicionar itens e o toque na linha encaminham aos editores canônicos existentes; esta tarefa não implementa as novas telas/fluxos 03 a 07. Receber abre o recebimento canônico somente quando o estado e perfil autorizados o permitem. Solicitação de fechamento, produção, conferência, entrega, alterações pendentes e cancelamento continuam com as regras e handlers atuais, acessíveis conforme o estado, sem ampliar acesso financeiro nem remover uma pendência real.
5. **Observações:** não exibir como recado operacional o preâmbulo técnico identificável `[TESTE DEC437]`; sua íntegra permanece consultável no histórico/detalhe. Observações reais e exceções do item, como retirada de ingrediente, permanecem visíveis ou no detalhe correspondente; não apagar nem regravar texto existente para limpar a interface.
6. **Avisos e temas:** preservar DEC451, filas, agrupamento e sinalizações. Não marcar ciência nem resolver pendências ao navegar/recolher. Usar componentes canônicos, escala de leitura, alvos de toque e temas dia/noite; não criar variantes locais para botões equivalentes.
7. **Fora do escopo:** nova divisão por item, vaquinha, motor financeiro, junção/transferência, correção e encerramento novos das etapas 03–07. Preservar as capacidades já implementadas, DEC443 (sem consumo), DEC444 (operação direta com financeiro preservado), DEC446 (lançamento) e DEC449 (busca tolerante).

O preview deve utilizar componentes reais com dados demonstrativos isolados e impedir gravações reais. A revisão humana no mobile encerra esta etapa antes de novas implementações.
