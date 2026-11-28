# DEC-CATALOGO-255 — navegação em duas linhas, Estoque e PDV

Status: approved_later. Fonte: pedido explícito do usuário nesta conversa em 06/10/2026, após DEC-CATALOGO-254.

## Pedido literal

> otimo. eu gostaria que a lista de preços fosse pra dentro do menu estoque, assim teriamos espaco para todos os icones caberem em duas linhas, organizados e com mesmo espaco entre eles - inclusive com chevron para expandir e retrair as linhas, semelhante a do cardapio. organize a primeira e segunda linha conforme prioridade dos icones, e tbm familiaridade, para ficilitar o uso pelo gerente e assim tbm em cada tela de cada atendente. obs. venda pode se chamar pdv, correto?

O usuário delegou a organização por prioridade e familiaridade. A execução aplica essa delegação aos acessos existentes; não cria permissões de inventário nem muda regras comerciais.

## Aplicação delimitada

1. Gerente: primeira linha PDV, Presencial, Delivery, Produção, Caixa; segunda Cardápio, Clientes, Estoque, Gestão, Usuários. Duas grades de cinco colunas iguais, sem deslocamentos ópticos individuais. Ambas inicialmente abertas, para preservar a disponibilidade atual dos atalhos; o chevron recolhe/reabre a segunda.
2. Demais perfis: reutilizar o mesmo componente e ordem de referência, filtrando acessos existentes. Preservar atalhos Mesas do atendente e Conveniência do Caixa, restrições de Delivery por unidade e indicadores reais. O menu Estoque dá à equipe apenas o caminho para a Lista de preços que já podia consultar; não concede acesso adicional a operações de inventário.
3. Lista de preços fica no menu Estoque autenticado, com volta contextual àquele menu. Rotas técnicas anteriores continuam válidas; selecionar produto/opção continua encaminhando ao resolvedor autoritativo existente, sem escrita automática.
4. Venda passa a PDV nos atalhos e títulos de entrada de balcão. Eventos históricos, como Venda fechada, identificadores, rotas técnicas e fluxos de Delivery ficam preservados.
5. Reutilizar CategoryExpander de src/pages/catalog/page.tsx, com os mesmos estilos e defaults do Cardápio e parâmetros acessíveis para a navegação. Reutilizar superfícies, botões, tokens e volta canônicos no menu Estoque. Nenhuma variante visual equivalente local.

Fontes verificáveis anteriores: src/pages/dashboard/page.tsx (atalhos, indicadores e superfícies); src/pages/dashboard/_lib/modules.ts (perfis existentes); src/pages/catalog/page.tsx (CategoryExpander); src/pages/price-list/page.tsx (acesso gerente/atendente/caixa e seleção autoritativa); src/App.tsx (navegação ligada à credencial); fontes DEC-CATALOGO-251, 253 e 254 (fluxos e DNA preservados). A posição anterior da Lista de preços e o nome do acesso Venda são atualizados apenas nos pontos deste pedido; as demais regras de DEC-251 continuam vigentes.

## Preservação e contrato

Contrato .codex/current-task.yaml, tarefa navigation-stock-pdv-255. Baseline anterior em %TEMP%/alvorada-navigation255-before.json: 646 entradas de alterações preexistentes, staging vazio; hashes de 1.312 arquivos protegidos e duas configurações locais. Não alterar backend, dados, configurações comerciais, credenciais, histórico ou arquivos fora do contrato. Sem staging, commit ou push.

## Validação

**141 testes / 10 arquivos sem falhas**: 54 testes da navegação, menu Estoque, retorno contextual, perfis/unidades, mudança de sessão e entradas PDV; 87 testes anteriores protegidos de contrato do Cardápio, Produção e seleção autoritativa de produto/cliente no PDV. Execução com um worker e limite de 15 segundos por teste/hook. Nenhuma expectativa de testes protegidos foi alterada. Evidências: %TEMP%/alvorada-navigation255-targeted.log e alvorada-navigation255-preserved-tests.log.

TypeScript da aplicação, `npm run build`, `npm run lint` e `npm run guard:all` aprovados. Build conserva os avisos anteriores de pacote principal acima de 1 MB e anotações da dependência Zod; sem erro de compilação.

Preservação: hashes de **1.312 arquivos protegidos** e duas configurações locais intactos, incluindo todo o backend. Cardápio idêntico após retirar apenas os parâmetros reutilizáveis do CategoryExpander; seus defaults e estilos preservados. Presencial e PDV idênticos após retirar apenas as substituições de copy autorizadas. Decisões anteriores intactas. HEAD, branch e staging vazio preservados. Evidência %TEMP%/alvorada-navigation255-preservation.json.

QA pela sessão real existente do gerente/Matriz: primeira e segunda linhas corretas, recolher/reabrir por Enter, Estoque → Lista de preços → Estoque → painel, preços e opções reais carregados, entradas PDV. Sem escrita comercial de homologação. Na área visível de 319 × 694, as dez células têm largura de 51,7969 px, altura de 56 px e intervalo de 4 px, em duas grades idênticas; rótulos inteiros em uma linha. A conferência visual detectou e corrigiu a quebra de Presencial, sem alterar a fonte/tamanho comum. Essa evidência visual corresponde à tela estreita disponível; não é uma captura de desktop em 1280 px.

Capturas locais: %TEMP%/alvorada-navigation255-expanded.png, alvorada-navigation255-stock.png e alvorada-navigation255-prices.png; medidas em alvorada-navigation255-layout.json. Não publicar dados privados nem criar novos logins para QA.
