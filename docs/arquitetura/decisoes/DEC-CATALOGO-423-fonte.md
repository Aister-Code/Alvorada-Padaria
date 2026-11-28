# DEC-CATALOGO-423 — Painel em Lista livre

Status: approved_later. Data: 21/10/2026. Complementa DEC421/422 na apresentação dos acessos.

## Aprovação e referência verificável

Pedido humano: “ajuste para ficar conforme vc enviou o visuzlize”. A aprovação sucede a comparação da captura atual com a proposta: retirar a faixa rotineira do topo, reservar o destaque do sino às autorizações imediatas, separar pedidos de solicitações administrativas e neutralizar as superfícies dos setores, mantendo cores nos ícones e títulos.

Referência aprovada: `C:/Users/aiste/.codex/visualizations/2026/10/20/01a15ab8-9292-7803-a72a-c733a36870b4/painel-pedidos-clean.html`, opção “Lista livre · recomendada”. SHA256: `a260a8f6c58ac6283e758760423f341db9ba60a13b62f8b0b4ca83af78d42c2b`. CSS de módulos/linhas e variante livre, e renderização do painel: títulos e ícones com cor, sem caixa externa nem faixa superior; etapas abertas com contagem e conversa; Lista inicial, Delivery aberto, Grade disponível e um setor aberto por vez.

Captura do problema: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-ea067ba9-61bd-4aea-b6f9-d612a129844e.jpg`. Apresenta faixa rotineira acima do cabeçalho, sino 99+, cartões coloridos, bordas superiores e Pendências 197, misturando unidades de contagem com o acesso de dois pedidos.

## Aplicação autorizada

- Componentes canônicos de Delivery, Balcão, Mesas, Encomendas e Pendências em superfície neutra, dia/noite. Sem caixas aninhadas, faixas superiores, contexto redundante “Em andamento” ou resumos duplicados no setor fechado. Divisão discreta somente entre setores.
- Lista livre inicial, Delivery expandido; Grade permanece selecionável. Preferência exclusiva do painel com versão nova, preservando a preferência das filas.
- Etapas em linhas abertas, contador à direita e conversa canônica; remover o segundo botão redundante de abrir a mesma etapa. Manter contagens factuais, estados desconhecidos, limites, destinos e autorizações existentes.
- Um acesso Pendências no painel, sem soma entre pedidos e registros administrativos. Ao abrir: Pedidos, Cancelamentos/Devoluções quando autorizados e Administrativo. Contagem administrativa exclui entradas vinculadas a pedidos e usa o mesmo filtro ao abrir; não subtrair o número de pedidos do total de eventos.
- Sem fallback rotineiro acima do cabeçalho. Reutilizar o slot canônico nas filas e no acesso do painel. Diálogo enxuto, cliente antes do pedido, “A corrigir” e histórico nos três pontos conforme DEC421/422.
- Sino com destaque apenas para autorizações factualmente pendentes, utilizando o snapshot já autorizado. Preservar acesso à central e alerta imediato existente, vibração e configuração sonora do aparelho.
- Nenhuma mudança em pedidos, credenciais, permissões, ciência, registros financeiros ou histórico. Não validar checkpoints futuros da jornada.

Baseline anterior a qualquer edição funcional: `C:/Users/aiste/AppData/Local/AlvoradaERP/qa423/task-start.json`; contrato e baseline anteriores preservados no mesmo diretório. Sem staging, commit ou push.
