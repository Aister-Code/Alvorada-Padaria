# DEC-CATALOGO-441 — Acesso real ao mapa aprovado de Mesas

## Evidência e autorização

Solicitação literal do usuário nesta conversa: **“ajuste, pois a tela mobile nao esta igual ao seu programado.”** Print verificável: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-36d8d62d-8f7f-4a61-acfe-6bc4f55668c9.jpg. A imagem mostra Mesas com o seletor Servidos · 2, duas fichas de pedidos e navegação Prontos/Concluídos. O cabeçalho já contém os atalhos ampliados e A corrigir · 0 factual.

A DEC-CATALOGO-440, seção Composição e comportamento aprovados, item 3, determina entrada geral em Mapa de mesas e preservação das etapas específicas no seletor. A proposta preservada em 440-proposta-aprovada.html contém o mapa de ocupação, áreas e filtros. A implementação anterior validou apenas a entrada direta em initialView=mesa; faltou o acesso claro pelo painel real de Pedidos, cujo setor Mesas só oferece filas por etapa.

## Correção autorizada dentro da proposta

1. Tornar acessível Mapa de mesas como primeira ação do setor Mesas expandido em Pedidos, usando controles e tipografia canônicos, em Lista/Grade e dia/noite. Reutilizar o destino geral mesas existente no App e não atribuir contagem de pedidos ao mapa.
2. Manter Servidos e demais filas explícitas com seus destinos, contagens e filtros originais. Servidos não representa mesas livres/ocupadas. O seletor interno continua permitindo alternar para Mapa de mesas.
3. Reiniciar o conteúdo da página Presencial quando o destino externo mudar entre mapa e fila, inclusive sem trocar credencial/unidade. Trocas locais pelo seletor continuam locais. Não conservar uma fila anterior sobre uma entrada geral nova.
4. Validar acesso pelo painel real e regressão fila → mapa, além do preview direto do mapa, dia e noite. A contagem A corrigir é factual: zero não pode ser artificialmente convertido em dois por causa de exemplo visual.

## Limites

Correção de integração da DEC440, sem proposta visual nova. Preservar cabeçalho, cores, permissões, critérios de ocupação, criação de comandas, correções, trocas e pagamentos. Não criar/ativar/liberar mesas nem executar troca dos pedidos #000007/#000008. Não editar App ou backend. Preview isolado usa exemplos identificados e bloqueia escritas; não simula autenticação no ERP real.

Linha de base anterior externa em C:/Users/aiste/AppData/Local/AlvoradaERP/qa441/before.json. Sem staging, commit ou push. Validar testes de navegação, tipos, lint e npm run guard:all.
