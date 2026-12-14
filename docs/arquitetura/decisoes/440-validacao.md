# DEC-CATALOGO-440 — Validação

Data: 22/10/2026. Decisões utilizadas: **DEC-CATALOGO-440**, **DEC-CATALOGO-439**, **DEC-CATALOGO-435**, **DEC-CATALOGO-432** e **DEC-CATALOGO-429**. Aprovação literal em `DEC-CATALOGO-440-fonte.md`; proposta preservada integralmente em `440-proposta-aprovada.html`. Contrato `mesas-cabecalho-mapa-440`; linha de base anterior externa em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa440/before.json`.

## Resultado

- Cabeçalho integrado canônico com ícones de 24 px e alvos de 44 px. A corrigir usa cápsula coral de 32 px, texto, quantidade factual e chevron; respeita os modos dia/noite e mantém o painel existente, autorizações, Acompanhamento e Histórico.
- Mapa canônico das mesas ativas com áreas Salão/Calçada, filtros Todas/Livres/Ocupadas, número em destaque, contorno neutro de 1,5 px e contas reais por mesa/grupo. Não há fila de pedidos duplicada abaixo do mapa, contagem de pedidos atribuída ao mapa nem navegação de etapas apresentada como próxima ação do mapa.
- Menu único conserva Lista/Grade e permite acessar a configuração/agrupamento existente conforme o perfil. Mapa tem preferência de formato própria, iniciada em Grade; as filas conservam sua preferência anterior. Seleção da área e filtro são locais e preservados ao voltar de uma mesa e pesquisar.
- Ocupação deriva da consulta completa autorizada. A consulta de cliente/pedido no servidor apenas encontra mesas; não calcula ocupação. Pesquisa numérica localiza mesas livres e mantém juntas as contas de grupos existentes, sem mover registros.
- Número da mesa precede cliente e pedido nos contextos elegíveis. Os avisos recebem somente número/área factuais do pedido da mesma unidade, com cache por pedido dentro da consulta autorizada; nenhum schema ou estado de negócio foi modificado.
- Não foram executadas mutações em atendimentos reais, pagamentos, agrupamentos ou troca de itens. #000007 e #000008 continuam reservados para a execução humana posterior. Abertura de comanda, regras de identificação, pagamentos e correções mantêm seus fluxos existentes.

## Verificações

1. **162 testes distintos em cinco suítes**: Presencial (34), Mesas (21), avisos administrativos (52), cabeçalho (15) e central administrativa (40). Cobrem navegação, filtros, busca por número/cliente, grupos com ocupação completa, retorno, contagem e escopo dos avisos, metadados de mesa somente na unidade autorizada, ausência de escritas e preservação das regras existentes.
2. As execuções conjuntas tiveram falha de inicialização do worker de Presencial. As suítes de Presencial e Mesas foram concluídas separadamente, com exit 0, em uma thread. Expectativas anteriores de fila duplicada, contagem no mapa e acesso ao agrupamento fora do menu foram ajustadas à proposta aprovada; nenhum teste foi excluído. Logs em `qa440/tests-page-final.log`, `tests-tables-final.log` e `tests-initial.log`.
3. **TypeScript `tsc -b` aprovado**. Foram corrigidos uma comparação tornada inalcançável após remover o rodapé do mapa e argumentos de teste incompatíveis com Testing Library. Sem mudança adicional de comportamento.
4. **Seis verificações responsivas no navegador**, dia/noite: frames de 390 px/normal, 320 px/grande e 360 px/normal. Sem overflow horizontal ou corte nos cartões. Ícones medem 24 px; sete alvos do cabeçalho medem 44 px de altura; cápsula mede 32 px. Números medem 30 px/32,4 px conforme escala. Cabeçalho reorganiza o título na largura mais estreita. Medições em `qa440/mobile-metrics.json`.
5. Navegador confirmou filtros de ocupadas, busca da mesa livre 11, abertura de A corrigir com Mesa 12/13 antes do cliente/pedido e retorno à área Calçada. Prévia isolada usa componentes reais, dados ilustrativos e bloqueia gravações. Evidência visual em `qa440/mobile-dia-noite.png`.
6. **ESLint e Prettier aprovados** nos arquivos funcionais/testes e na prévia. **Build de produção aprovado**, com 3.025 módulos transformados; permanecem os avisos anteriores de comentários de dependência e tamanho do bundle. Logs em `qa440/lint-final.log`, `format-final.log` e `build-final.log`.
7. **`npm run guard:all` aprovado**: integridade da linha de base, contrato, decisões ativas com fontes, copy, escopo, proteção de arquivos, staging vazio, fonte do catálogo e primitivos. Comparação final com a linha de base anterior em `qa440/scope-proof.json`, com branch/HEAD preservados e sem mudanças fora de allowed_files.
8. **Recarga limpa da prévia sem novos erros de execução**. O entrypoint isolado desmonta a raiz na atualização de desenvolvimento para evitar raízes React duplicadas. Evidência em `qa440/browser-final.json`.

## Preview

- ERP real: `https://padaria.local:5173/`. Recarregar no celular e selecionar **Mesas → Mapa de mesas**. A lista mostra somente as mesas efetivamente ativas e sua ocupação existente.
- Prévia comparativa isolada: `https://padaria.local:5173/.codex/qa/440-mobile.html`. Modos dia/noite, larguras e escala de leitura disponíveis. Não executa alterações nos pedidos reais.

Sem staging, commit ou push. Próxima etapa permanece aguardando conferência humana deste cabeçalho/mapa.
