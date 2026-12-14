# Validação DEC-CATALOGO-323

## Resultado

1. A montagem do cardápio limpa a rolagem da superfície e do documento antes da apresentação, desativa a restauração automática enquanto o cardápio está aberto e trata pageshow/retorno por cache. Cancela o ajuste do próximo frame quando o cliente começa a interagir e restaura a política anterior ao sair.
2. A inicialização do cardápio converte a preferência automática system em light antes da pintura. Mantém a escolha explícita light/dark e o parâmetro de preview theme. O provedor interno do ERP e a programação comercial de produtos não foram alterados.
3. A sacola mantém Continuar. A etapa Seus dados agora usa Ir para pagamento. Pagamento mantém Revisar pedido e a revisão mantém Enviar pedido. A apresentação vem da mesma ação canônica nos dois temas.
4. Ajuda continua no padrão existente: após a primeira rolagem útil, persistente na sessão e nas superfícies elegíveis.

## Testes

- Linha de base: checkout e contratos da página, 89 testes aprovados.
- Depois: 104 testes aprovados, zero falhas; inclui 15 novos casos de montagem, restauração, cancelamento por interação, limpeza, padrão dia em aparelho escuro, escolhas manuais e CTAs por etapa nos dois temas.
- TypeScript tsc -b e ESLint dos cinco arquivos funcionais/de teste: aprovados.
- Vite build: aprovado; avisos já existentes de tamanho do pacote e anotações de dependência.
- Preview mobile 390 × 844: modo dia e noite; abertura e recarga no topo, seleção manual do tema, Ajuda após rolagem, sacola com Continuar e dados com Ir para pagamento. Nenhum pedido de teste foi enviado.
- Evidências: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa323/sacola-dia.png, sacola-noite.png, dados-dia.png, dados-noite.png; relatórios baseline-tests.json e verified-tests.json.

## Escopo

Decisões usadas: DEC-CATALOGO-323 e DEC-CATALOGO-319. Contrato e linha de base registrados antes dos ajustes funcionais. Alterações antigas preservadas. Sem commit, staging ou push.

## Guards

A tentativa de npm run guard:all encontrou npm indisponível no PATH deste ambiente. Executados diretamente com o Node instalado os mesmos nove scripts da cadeia; resultado registrado em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa323/guards.json.
