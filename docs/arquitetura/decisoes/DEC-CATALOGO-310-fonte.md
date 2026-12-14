# DEC-CATALOGO-310 — Identidade original no login e fonte oficial

Status: approved_later. Aprovação explícita nesta conversa de 08/10/2026: “essas sao a completa e a solo. pode substituir conforme sugeri”. Pedido anterior: corrigir acabamento para ficar como a original, substituir no login geral, manter tamanho e deixar oficial para próximos usos.

## Fontes verificáveis

- Matriz anexada pelo usuário: C:/Users/aiste/OneDrive/Documents/Projetos/imagens ssm/ID Alvorada Padaria/5.png. SHA-256: e9b76c1a6ec8de980338305a8837009d67d91e9a93dd4ff3e1ef65acd7212ac3. Variantes completas na metade inferior, símbolos na superior.
- Mesma pasta de identidade: 3.png contém o mesmo lockup completo em resolução maior, sem sombra. SHA-256: fb3d14edb375c64b66cba0eeed337e6b427d7aaf3272a3815395e5b919c54f68.
- Cópias integrais preservadas no projeto: src/assets/branding/fontes/identidade-completa-original.png e identidade-variantes-original.png. Os hashes são idênticos aos originais.
- PDF da mesma pasta inspecionado: contém pranchas raster, sem curvas vetoriais editáveis. Nenhum redesenho ou fonte substituta é autorizado.
- src/pages/login/page.tsx:229 mantém AlvoradaLogo lg com w-56 (224 px); o quadro original do asset é 1228×867. O símbolo mantém quadro 609×554 e classes anteriores.

## Implementação autorizada

Componente canônico importa quatro envelopes SVG locais da imagem original intacta. SVG mantém os pixels, recorta a área da marca e calcula a cobertura da tinta a partir do canal vermelho: alpha = (R - 93) / (253 - 93). Os dois extremos são as cores exatas oliva #5d5822 e pêssego #fdc9ab da matriz. A mesma cobertura serve para dia/noite; não há gradiente, sombra, tipografia remontada ou reconstrução de curvas. São imagens raster originais dentro de um envelope SVG, não vetores reconstruídos.

Recorte completo: x402 y284 largura1117 altura513 na prancha 3; recorte solo: x157 y128 largura306 altura292 no quadrante superior esquerdo da prancha 5. Escala uniforme e centralização conservam quadros e espaço ocupado, sem esticar o símbolo para simular as proporções incorretas anteriores. Ponto legado ui/alvorada-logo.tsx passa a delegar ao canônico para evitar futuras reconstruções concorrentes.

Somente allowed_files. Login, autenticação, controles, cores da interface, catálogo e imagens comerciais não mudam. PNG v1 anteriores ficam preservados para histórico e deixam de ser importados pelo componente. MarcaAlvorada.md é a referência oficial de reutilização.

## Validação planejada

Conferir hashes das fontes, quadros de tamanho, renderização dia/noite e solo, login mobile/desktop, suite existente do login, lint, build e npm run guard:all. Linha de base inicial: C:/Users/aiste/AppData/Local/Temp/alvorada-310-before/initial-baseline.json. Sem staging, commit ou push.

## Evidências de conclusão — 08/10/2026

11 testes existentes do login aprovados; ESLint dos dois componentes e build TypeScript/Vite aprovados. Conferência real no navegador: marca completa em dia/noite, dimensão 224×158,140625 px, sem fundo residual, e símbolo solo com vazados preservados. Mobile 360×800 com scrollWidth 360; captura do login claro em C:/Users/aiste/AppData/Local/Temp/alvorada-310-login-mobile-dia.png e escuro em alvorada-310-login-mobile-noite.png; solo em alvorada-310-solo-dia.png. Fontes copiadas com hash idêntico. Comparação com a baseline inicial: zero alterações fora de allowed_files, branch/HEAD/staging preservados e código do login intacto. guard:all executado para concluir o contrato.
