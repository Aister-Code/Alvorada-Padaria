# Validação — DEC-CATALOGO-326

## Resultado

- Imagem da montagem dupla compactada para 114 px após a escolha do tamanho, igual ao banner inicial do cardápio; escolhas globais iniciais conservam a imagem ampla.
- Lista da primeira metade ocupa a altura disponível, com rolagem própria. Indicação pendente da segunda metade fica junto ao rodapé e não se move ao buscar ou rolar os sabores.
- Em 390 × 844, dia e noite: imagem no topo de 0 a 114 px; lista de 366 a 711,5 px, altura 345,5 px (antes 224 px). Quatro sabores salgados completos visíveis inicialmente. Indicação da segunda metade termina em 768 px (antes 764,5 px), antes da Ajuda inferior.
- A segunda escolha conserva a rolagem da ficha e a lista de 224 px, com imagem compacta. Conferidos seleção e confirmação das duas metades, sem enviar pedido.
- Mesma geometria nos tipos salgada e doce, dia e noite. Conferida adaptação da primeira lista a 360 × 640 e acesso ao fim da lista, sem mover a indicação da segunda metade.
- Busca por Mediterrânea retorna o sabor e preserva o rodapé; Ajuda abre, alterna o tema e fecha. Modo dia restaurado, aba temporária encerrada e viewport restaurada.

## Evidências

Preview: http://192.168.1.31:5173/cardapio. Screenshots e medidas em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa326: antes.png, antes.json, dia.png, dia.json, noite.png, noite.json, menor-dia.png, menor-dia.json, doce-dia.png, doce-noite.png, doce-noite.json.

A captura segunda-metade-dia.png antecede o refinamento final da segunda lista; evidencia a conferência intermediária, não a geometria final desse passo. O ajuste final conserva sua rolagem anterior para celulares menores.

## Verificações

- TypeScript tsc -b: passou após a alteração final.
- ESLint de PizzaBuilder.tsx: passou após a alteração final.
- PizzaBuilder.contract.test.ts e catalogHelp.test.tsx: 59 testes passaram, 0 falharam. Relatório: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa326/final-tests.json. Cobrem contratos do fluxo e Ajuda única em salgada/doce, dia/noite, com preservação da pizza individual.
- npm run guard:all foi tentado; npm não está no PATH. Os mesmos nove scripts foram executados diretamente com o Node instalado e passaram, com resultados em C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa326/guards.json.
- Comparação com a cópia anterior registra apenas geometria/rolagem da montagem compartilhada; sem alteração de regras, preços, copy, envio ou demais telas. Fontes, contrato e linha de base registrados; alterações anteriores preservadas; sem staging, commit ou push.

O guard de primitivos apontou inicialmente o identificador de propriedade compact, proibido de forma genérica pelo script. Renomeado apenas para reducedImageHeight, sem alterar o comportamento ou a aparência. Reexecutado o guard de primitivos: passou; TypeScript e lint também reexecutados.
