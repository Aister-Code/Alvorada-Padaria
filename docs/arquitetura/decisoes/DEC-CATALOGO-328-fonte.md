# DEC-CATALOGO-328 — Alinhamento dos rodapés e grade fixa expansível

## Autorização específica

Em 2026-10-10, após a lista numerada de seis ajustes, o usuário selecionou a proposta de crescimento do card do item 2 e respondeu:

> é possviel ajustar sem fazer com que o card cresça? pois enho medo de desconfigurar o que jah temos como base. o restante pode implementar como sugeriu, apenas me informe como pode fazer nesse para que eu tbm aprove

A autorização abrange somente os itens 1, 3, 4, 5 e 6. O item 2 permanece pendente: não alterar altura, largura, descrição ou bloco de preço dos cards nesta decisão. A solução alternativa será apresentada para aprovação própria.

## Proposta aprovada na mensagem anterior

1. Ajuda da barra verde da sacola: centralizar verticalmente ícone e texto na barra inteira, com divisória na altura útil, mantendo Ajuda integrada. Elegíveis: Destaques, categorias e busca.
3. Rodapé Incluir: alinhar quantidade, ação e Ajuda pelo centro com alturas compatíveis, organizar ação e valor em duas linhas previsíveis e preservar destaque do valor e divisória. Elegíveis: fichas de Padaria, Lanches, Bebidas, Porções, Caldos, Conveniência (unidade/pacote/kg) e pizzas.
4. Conferir edição pela sacola, Sacola, Seus dados, Pagamento, Revisão e confirmação; corrigir somente onde o mesmo desalinhamento aparecer, preservando textos e funções.
5. Rodapé do gerente: Pedidos, PDV, Produção, Caixa e chevron na base e nas mesmas posições ao expandir. Demais acessos aparecem acima em grade: Separação, Cardápio, Clientes, Estoque, Gestão e Usuários. Três colunas, ou duas em telas estreitas/fonte ampliada, sem rolagem lateral. Linha principal imóvel. Abrange demais perfis que usam o mesmo componente, respeitando seus acessos autorizados.
6. Validar cada ajuste em dia/noite, fontes P/M/G e mobile, testes pertinentes e guard:all.

## Evidências locais antes da edição

- Screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-8238c24c-1ec6-4a7a-bb6c-7beec00154ec.jpg`: Ajuda deslocada para cima na barra verde em fonte ampliada.
- Screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-b4c1c248-859e-48c2-8193-1865cdbc5ee0.jpg`: mesma barra e indicação A partir de (item 2 pendente).
- Screenshot `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-ecc1332a-0edb-4fe3-acd0-2c5f2942f3dc.jpg`: quantidade mais baixa que a faixa Incluir/Ajuda e quebra de texto sem proporção comum.
- `src/pages/catalog/page.tsx:2616`: barra verde usa CatalogBagButton e CatalogHelpTrigger integrado; alinhamento dependente de h-full.
- `src/pages/catalog/_components/CatalogActionBar.tsx:18`: quantidade fora da faixa compartilhada com alinhamento vertical center e altura própria.
- `src/pages/catalog/_components/ProductSheet.tsx:927`: todas as fichas reutilizam CatalogActionBar; texto/total dentro da ação.
- `src/pages/catalog/_components/PizzaBuilder.tsx:2617`: rodapé de pizza usa os mesmos primitivos e texto/total existentes.
- `src/pages/dashboard/_components/OperationalDock.tsx:129`: nav no fluxo flex da tela; segunda linha horizontal posicionada depois da principal.
- `src/pages/dashboard/page.tsx:410`: ações autorizadas por perfil e ordem atual dos acessos; não mudar esse arquivo nem permissões.
- Originais e estado sujo anteriores em `C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa328/baseline` e `status-before.txt`.

## Evidências de conferência do item 5

O aviso da Central aparece antes da página `h-svh` no fluxo. A medição local mostrou a linha de atalhos 73 px abaixo da janela antes de um clique que rolava a página. A ancoragem à janela e a reserva da altura efetiva da navegação (incluindo o deslocamento positivo da página) corrigem o item 5 aprovado, sem editar a página protegida. A grade continua acima da linha principal e o conteúdo reserva o espaço ocupado.

Medições finais e screenshots em `qa328/gerente-pmg-dia-noite.json` e `qa328/gerente-dia-g.png`, `qa328/gerente-noite-g.png`: mesma posição antes/depois, margem inferior de 4 px, sem rolagem lateral ou corte dos nomes.

## Limites

Reutilizar componentes canônicos existentes. Preservar ícones, cores, nomes, preços, unidades, cliques independentes, validações e permissões. A grade substitui somente a apresentação horizontal dos acessos adicionais descrita em DEC-CATALOGO-269/272; suas demais regras permanecem. O alinhamento complementa DEC-CATALOGO-327/193 sem reintroduzir Ajuda duplicada ou flutuante.

Sem alteração do item 2, dados de produtos, imagens, regras comerciais, infraestrutura HTTPS, staging, commit ou push.
