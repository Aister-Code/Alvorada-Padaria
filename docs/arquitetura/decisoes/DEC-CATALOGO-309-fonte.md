# DEC-CATALOGO-309 — Cabeçalhos e retorno compacto

Status: approved_later. Aprovação explícita do usuário nesta conversa, em 08/10/2026: “pendencias por areaa poderia trasnferir pro funil? perfeito, implemente o back e as telas elegiveis”.

## Escopo aprovado

O usuário pediu o tamanho do retorno do Cardápio nos demais elegíveis, título Central Administrativa por extenso e ações na primeira linha. Também pediu remover o subtítulo redundante e o símbolo estático de Matriz em todos os elegíveis. Minhas/Da unidade passa a um ícone de pessoa com chevron ao lado de Nova mensagem. Busca usa lupa e funil; Pendências por área fica dentro dos filtros, restrita à gerência. Os filtros reais de área, tipo e unidade e suas permissões continuam disponíveis.

O retorno canônico já oferece círculo de 34 px, seta de 18 px e área de toque de 44 px em HeaderSurfaceBackButton.tsx. Esse passa a ser o padrão de todos os consumidores. Retornos locais de Caixa legado, Painel de Pedidos e WhatsApp reutilizam o mesmo componente. Paginação, fechar e cancelar conservam suas funções e controles.

Elegíveis: Central Administrativa, Agenda, PDV e venda Delivery, Caixa e seus detalhes, Presencial/balcão/mesas/comandas, recepção e expedição Delivery, Produção e Separação, Clientes, Usuários/Permissões, Estoque, Lista de preços, configuração do Cardápio, retorno do catálogo ao sistema, edição de produto e pizza, checkout, pedidos e promoções do catálogo, WhatsApp e conversas, Painel de Pedidos e Caixa legado. Cabeçalhos sem retorno não ganham um. Títulos completos podem ocupar duas linhas em telas estreitas ou escala grande; nenhuma abreviação administrativa é introduzida.

## Fontes verificáveis

- Pedido e aprovação literal acima, além das mensagens do usuário sobre ícones no cabeçalho, “essas palavras abaixo do cabecalho nao precisa” e “eliminar esse simbolo de matriz, inclusive de todos os elegiveis”.
- Prévia aprovada: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/central-administrativa-clean.html. A instrução mais recente coloca Pendências por área no funil.
- Componentes locais HeaderSurfaceBackButton, OperationalPageHeader, OperationalDialog, DashboardMenu, InputGroup e ManagerIssuePrimitives: tipografia, superfícies, acessibilidade e controles canônicos.
- DEC-CATALOGO-308 conserva os fluxos e autorização da Central; 307 conserva áreas e resoluções; 299/263/214 conservam o DNA do catálogo. 309 altera somente a disposição visual descrita, sem substituir decisões de dados ou segurança.

## Limites e verificação

Somente allowed_files de .codex/current-task.yaml. Linha de base original em C:/Users/aiste/AppData/Local/Temp/alvorada-309-before/initial-baseline.json, capturada antes das edições. Unidade continua validada e selecionável; sua identificação no cabeçalho permanece disponível a leitores de tela sem o pictograma estático. Nenhuma alteração de backend, envio, PIN, produto, staging, commit ou push.

Validar navegação do funil, abrangência gerencial e retorno à Central, bloqueio durante gravação, suites afetadas, lint, tipagem/build, guard:all e aparência mobile/desktop em dia/noite.

## Evidências de conclusão — 08/10/2026

73 testes distintos aprovados nas oito suites afetadas (Central, retorno/bloqueio do painel, navegação do catálogo, Caixa legado, Painel de Pedidos, segurança e aceitação do WhatsApp e Presencial). As duas suites da Central, com 11 testes, foram executadas novamente após o ajuste final do cabeçalho. ESLint dos arquivos de implementação/teste, tipagem, build de produção e guard:all aprovados.

QA com componentes reais e dados fictícios em prévia isolada sem gravações: 320/360 px, desktop 1200 px, dia/noite, escala grande, menu Minhas/Da unidade, Nova mensagem, filtros, acesso às áreas e retorno às mensagens. Colaborador não recebe os acessos gerenciais. Retorno medido com toque 44×44 px e círculo 34×34 px também no WhatsApp. Sem rolagem horizontal nos tamanhos verificados. Espaçamento responsivo do cabeçalho comum conserva “Administrativa” inteira em 320 px com escala grande.

Capturas em C:/Users/aiste/AppData/Local/Temp/alvorada-309-mobile-dia.png, alvorada-309-mobile-funil.png, alvorada-309-mobile-noite.png, alvorada-309-desktop-dia.png e alvorada-309-whatsapp-mobile.png. Baseline original e cópias dos arquivos anteriores preservados em TEMP/alvorada-309-before; comparação de escopo em workspace-comparison.json no mesmo diretório. Nenhum arquivo externo ao escopo, branch, HEAD ou staging alterado. As abas do usuário foram preservadas e a prévia temporária encerrada.

Complemento de validação: page.test.tsx do Presencial foi incluído em allowed_files antes de editar sua expectativa antiga do pictograma de unidade. A consulta continua testando a mesma unidade concreta e credencial; o cabeçalho agora identifica a unidade para leitores de tela sem o ícone removido. Seus 17 testes e lint passaram. Baseline do primeiro escopo preservado e nova captura canônica; a conferência final também compara com o início original da tarefa, com zero alterações fora de allowed_files e 1821 arquivos protegidos preservados.
