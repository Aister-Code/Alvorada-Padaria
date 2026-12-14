# DEC-ERP-336 — Ficha térmica da cozinha

Data: 11/10/2026. Decisões usadas: DEC-ERP-336, DEC-ERP-322 e DEC-CATALOGO-311. Aprovação direta registrada em DEC-ERP-336-fonte.md. Contrato de sete arquivos e baseline capturados antes da alteração funcional; HEAD e branch preservados, sem staging, commit ou publicação.

## Alteração

Somente a janela gerada por “Imprimir ficha da cozinha” recebeu papel de 80 mm, margem interna de 4 mm, Arial preta sobre branco, quebra de palavras longas, itens legíveis e altura calculada pelo conteúdo. A altura é recalculada a cada impressão; o botão da janela fica fora do papel e oculto na impressão. O mesmo formato serve aos temas dia e noite.

Todos os dados existentes foram mantidos: pedido, origem, revisão, responsável, horário, cestinhas, quantidades, nomes, setores, detalhes, marcações e instrução de confirmação física. A abertura continua no clique, com operação print autorizada antes da renderização. Rejeição fecha a janela. Dados continuam sendo inseridos como texto literal. Não há alteração no backend, no chat, nos controles da Conferência ou em impressoras do Windows.

## Validações

- 12 testes frontend de Conferência aprovados, incluindo oito casos de impressão: conteúdo, largura e margens, cálculo de altura e reimpressão, texto literal, janela bloqueada, operação rejeitada e restrições de estado/permissão.
- Três testes existentes de comprovante térmico aprovados.
- Oito testes backend de fulfillment aprovados; imprimir continua sem confirmar preparo, e liberação incompleta continua bloqueada.
- ESLint dos dois arquivos de código aprovados; TypeScript frontend com incremental desativado aprovado; Prettier aprovado.
- Vite build aprovado. Avisos existentes de tamanho do bundle e comentários de dependências não impediram a compilação.
- Revisão independente sem achados relevantes na implementação. Ficha fictícia gerada pela função real, sem chamadas ao banco, em qa336/ficha-cozinha-80mm.html.
- A tentativa de conferir visualmente esse HTML local foi bloqueada pelo navegador por não aceitar file://. Nenhum contorno foi realizado. Não se declara validação de renderização visual ou teste físico concluído.
- O resultado final de npm run guard:all está registrado em qa336/guard-all.log. O comando usa o launcher local de compatibilidade já existente em qa331/guard-tools/npm.cmd, que encaminha ao pnpm do runtime; não foi instalado outro gerenciador.

## Limite físico

A impressão deve ser testada na Elgin i9 USB com bobina de 80 mm conectada ao notebook Windows 11 do caixa. Confirmar driver, seleção da impressora, tamanho de papel, margens, alimentação e corte. Nenhuma impressão física foi enviada nesta tarefa.

Artefatos locais: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa336. O estado anterior do contrato e baseline foi preservado nesse local.
