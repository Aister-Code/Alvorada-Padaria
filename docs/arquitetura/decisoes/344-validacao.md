# DEC-CATALOGO-344 — Validação e ativação dos quatro ajustes

Referência: 13/10/2026, America/Manaus/Rondônia (UTC−4). Aprovação e fontes em DEC-CATALOGO-344-fonte.md. Decisões usadas: DEC-CATALOGO-344, 343, 342, 341, 340, 338 e DEC-ERP-336. A regra posterior da DEC344 libera a impressão anterior ao aceite; as demais autorizações anteriores continuam.

## Resultado

1. Impressora precede conversa desde Recebidos de Delivery/retirada/Todos e pedidos presenciais registrados antes do primeiro envio. Emite ficha80mm factual identificada como Aguardando aceite/Aguardando envio, sem aceite, encaminhamento, conferência, preparo ou cestinhas automáticos. Etapas já aceitas/enviadas preservam o controle operacional anterior. Snapshot imutável, revisão/fingerprint/nonce/autor/hora e histórico próprio, unidos aos eventos legados. Retentativa recupera a emissão original inclusive se outro operador aceitou e o componente mudou de etapa; alteração de sessão/unidade/pedido ou cancelamento continua protegida. A ficha preliminar conserva escolhas, pizza de dois sabores, tamanho, observações e quantidades por kg, sem inventar configuração em itens legados.

2. Chat global repetido retirado dos cabeçalhos Delivery, Presencial/Balcão/Mesas, Entregas e seu painel independente. Chat da etapa, alertas, chat individual e Conversas no seletor principal permanecem. Produção, Conferência, Cestinhas e Financeiro já tinham um chat de etapa; não receberam duplicidade nem perderam esse acesso. Chat segue nativo do ERP.

3. Linha Pedido/protocolo/quantidade contém +, lápis e chevron como controles irmãos. Adicionar abre inclusão existente; editar usa ficha única ou seleção de vários. Cliques não expandem Pedido nem gravam antes de salvar. Menu omite só Editar repetido onde atalhos são elegíveis; preserva cancelamento, retorno e histórico. Autorização direta, posterior, financeira, revisão e demais perfis mantêm o servidor anterior. Delivery/Todos, Balcão/Mesas, Entregas, Financeiro/Caixa canônico e Produção/Separação autorizadas usam o componente; Conferência com commercialActions=false, Cestinhas e Caixa legado não ganham edição comercial. Mesas conserva Adicionar consumo/Rodada, pois esse fluxo cria consumo pendente e difere da alteração comercial de uma rodada já registrada.

4. ListFilter no extremo direito do seletor compartilhado, nome acessível Filas, contagem e sinal laranja preservados. PDV existente precede chat/seletor. Área de toque, foco, fechamento, temas e escalas mantidos. Quando título e ferramentas não couberem, o grupo de ferramentas passa inteiro à linha seguinte, preservando a palavra inteira e Filas à direita.

## Validações

- **426 casos distintos aprovados** nos relatórios mais recentes, sem casos pendentes. Cabeçalhos58, controles/editor90, filas218 e impressão/backend60; reteste final de19 substitui resultados anteriores, sem somar casos repetidos. Prova: qa344/validation-summary.json e relatórios listados.
- Tipos da aplicação e tipos estritos do backend aprovado passaram. Build passou; permanece apenas o aviso preexistente sobre tamanho do bundle.
- Lint dos **49 arquivos de código alterados** com zero erros e avisos, formatação aprovada. npm run guard:all passou antes da ativação; repetir no fechamento após este registro.
- Falhas iniciais foram investigadas: fixtures de histórico precisavam responder com array no novo leitor unificado; jsdom precisava do hook de dispositivo; fixture de autenticação precisava de PIN fictício válido e sessão confirmada; referências do histórico precisavam apontar para sua seção. A tipagem explícita do histórico preservou o campo opcional preliminary. Duas comparações impossíveis em comandas ativas foram retiradas; reteste funcional passou. Aviso de dependências no mock foi corrigido preservando callbacks.
- Revisão independente encontrou um leitor secundário de Conferência omitido e a retentativa após troca de etapa; ambos foram corrigidos e cobertos. Nenhuma asserção de autorização, histórico, quantidade, configuração ou progressão foi removida para obter sucesso.

## Ativação e preservação

Ativado somente em http://127.0.0.1:3210. Cópia completa do banco e armazenamento antes/depois, simulação sem exclusão de índices e deploy local concluídos. A tabela orderPrintEmissions e seus dois índices foram adicionados; **zero emissões reais** foram criadas na tarefa.

Todos os dados e arquivos existentes foram preservados: 209 entradas anteriores sem remoção ou mudança de conteúdo comercial/armazenamento. A única diferença estrutural é o novo metadado de tabela e seus arquivos vazios/esquema. Prova: qa344/data-preservation-proof.json. Comparação dos ZIPs considera essa adição expressamente aprovada, sem ignorar mudanças em pedidos, usuários ou mídia. Configuração, env e gerados permanecem com hashes idênticos. Arquivo temporário de ativação removido, sem credencial em argumentos ou logs.

Preview e módulos respondem HTTP200 no desktop e endereço LAN; consultas novas de contexto e histórico recusaram credencial fictícia sem sessão. Prova: qa344/preview-probe.json. Isso não equivale à inspeção visual autenticada: acesso automático ao navegador integrado foi bloqueado pela política de URLs e não foi contornado. Impressão física da Elgin i9 USB80mm não foi executada; histórico descreve emissão, não saída física comprovada.

Sem operação comercial real, alterações de usuários/PINs, mensagens, aceite, pagamentos, impressão física, staging, commit, push ou publicação HTTPS.

