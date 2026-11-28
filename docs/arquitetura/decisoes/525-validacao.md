# DEC525 — validação e operação

Decisão usada: **DEC-CATALOGO-525**, aprovada pelo usuário. O contrato e a baseline anteriores da DEC524 estão preservados na pasta de evidências. Sem staging, commit ou push.

## Resultado funcional

- QR de local e de atendimento, consumos automáticos por navegador, nome opcional e isolamento da consulta de cada consumo.
- Solicitações aguardam confirmação do responsável autorizado. Uma nova rodada usa os itens canônicos e conserva entregas anteriores.
- Recebimento por valor ou item/quantidade, sem repetir unidades já pagas; crédito anterior exige seleção explícita. A divisão de Mesas existente continua disponível.
- Troco devolvido, aplicado ao saldo ou destinado explicitamente à gorjeta. Gorjeta separada do consumo e incluída no dinheiro físico a conferir.
- Entregas por quantidade, histórico cronológico, recibos com itens e valores efetivamente recebidos.
- Indicador compacto e detalhe por etapa, com prazo configurável por etapa/categoria e estado neutro sem prazo.

## Evidências e verificações

Pasta: `C:/Users/aiste/.codex/visualizations/2026/10/26/01a17864-91a6-7222-b672-1b70dc7720da/qa-consumo-qr-525/`.

- `tests-final-serial.log`: **228 aprovados / 2 falhas preexistentes / 230 testes**, em 13 arquivos. Um worker e timeout de 30 segundos evitaram a saturação observada na primeira execução concorrente. Nenhum teste foi relaxado ou excluído do comando.
- As duas falhas são DEC311: “presencial mesa usa preparo físico e serviço separado” e “presencial retirada usa preparo físico e serviço separado”, em `fulfillment.test.ts`, com `correction_unavailable`. Já constavam da comparação baseline/current da DEC511, em `qa-historico-transferencia-511/legacy-comparison.log` (`sameFailures: true`). O módulo de correções e esses testes permaneceram protegidos.
- `new-round-check.log`: entrega anterior preservada ao confirmar nova rodada. A suíte final cobre o histórico do QR na chave correta, concorrência, repetição de transporte, privacidade, consumos, parcial, gorjeta e quantidade entregue.
- `thermal-final.log`: **11 testes de layout térmico aprovados**.
- `lint-final.log`: lint no escopo autorizado.
- `types-final.log`: 45 arquivos de fonte autorizados, zero diagnóstico no escopo; 23 diagnósticos fora do escopo pertencem a dependências de previews anteriores e não foram editados.
- `guard-before-deploy.log`: baseline, decisões, escopo, protegidos, staging, fonte comercial e primitivo canônico aprovados.

## Conferência visual isolada

Dados e mutações do preview passam por ConvexTest em memória. Não houve pagamento real, impressão física ou cadastro de QR/prazo real.

- Balcão em 360 px, dia: uma pizza de R$ 60,00 usou crédito explícito de R$ 50,00 e recebeu R$ 10,00. O resumo passou a R$ 60,00 recebidos / R$ 60,00 faltantes, com “1 de 2 pagos”. A quitação seguinte retornou à ficha com Pago e conservou Abertos.
- QR: inclusão pelo catálogo, nome em branco, solicitação pendente e acompanhamento do próprio consumo. A confirmação pelo responsável retirou a pendência e encaminhou só a nova rodada.
- Mesas em 320 px, noite e leitura ampliada: indicador e detalhe com consumo, solicitação a confirmar, itens em preparo e tempo restante, sem perda dos valores financeiros.
- Desktop: configuração de responsável, mesa e QR exportável, e configuração dos prazos na mesma camada operacional.
- Capturas: `mobile-payment-items.png`, `mobile-mesa-timing.png` e demais capturas finais da pasta de evidências.

## Ativação

Menu operacional → **QR e acompanhamento**: o gestor define o local, responsável e prazos reais. Sem prazo informado, o indicador permanece neutro. Os minutos do preview são exemplos fictícios, não configurações da empresa. QR geral do Balcão identifica consumos separados; QR do atendimento vincula novas solicitações àquela conta. Cada telefone recebe seu código ao primeiro envio.

O SDK instalado foi restaurado para a versão 1.45.0 que já atendia o backend local, sem alterar manifests nessa restauração. A dependência nova de QR é `qrcode-generator@2.0.4`. Não houve rebaixamento deliberado do backend.

Publicação concluída no backend local, sem remover índices nem semear dados de teste. `deploy-local.log` confirma o sucesso. `lan-health.json` confirma seis respostas HTTPS válidas no endereço do atalho, com os arquivos finais. Acesso: `https://padaria.local:5173/?v=525-consumos`. O guard final completo está em `guard-final.log`.
