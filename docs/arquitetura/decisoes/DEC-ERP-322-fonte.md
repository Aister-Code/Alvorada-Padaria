# DEC-ERP-322 — Empresa e comprovante Elgin i9

Status: approved_later. Fonte direta do usuário em 2026-10-09: “jah tem o local pra preencher os dados da empresa, como razao social, nome, cnpj, ie, endereço? pois emitiremos comprovante de compra a principio, e futuramente nf. vou enviar aqui o modelo da impressora pra vc jah deixar configurada a impressao (formatada tbm). essa impressora tem como deixar jah com drive e tudo pronto para ficar plug and play no pc do caixa?”

Fotos verificáveis: C:/Users/aiste/AppData/Local/Temp/codex-clipboard-c815598b-1e0a-416c-984f-954935d84b38.jpg (Elgin i9); C:/Users/aiste/AppData/Local/Temp/codex-clipboard-cd6e1a0c-1725-4254-98fb-df80804139ab.jpg (Acer Aspire 3). Respostas explícitas: Windows 11; USB e bobina de 80 mm.

Preparar cadastro empresarial por unidade em Caixa > Empresa e impressão, com razão social, nome fantasia, CNPJ, IE e endereço completo. Somente gerente altera; caixa consulta e imprime dentro da unidade autorizada. Persistência versionada e auditada; não preencher dados empresariais inventados. Reutilizar campos, marcadores, botões e escala canônicos do ERP em dia/noite. Validar CNPJ numérico/alfanumérico segundo a fonte Receita Federal abaixo.

Comprovante de compra não fiscal, em preto sobre branco, papel 80 mm: identificação empresarial, número/data, produtos e escolhas, quantidades/valores, subtotal, desconto/entrega quando existentes, total destacado e pagamentos realmente registrados. Não converter seleção de crédito/Pix em confirmação de recebimento. Emitir somente com pagamento confirmado, saldo zero e pedido ativo; guardar snapshot imutável para reimpressão idempotente. A impressão não recebe nem encerra o pedido. Não imprimir segredos, dados internos ou dados pessoais de outro cliente.

Preparação técnica: perfil Elgin i9 USB 80 mm, preview e impressão pelo diálogo normal do navegador, documentação e pacote oficial separado para instalação no notebook. Não afirmar instalação física concluída nem impressão silenciosa/plug-and-play sem teste. Não alterar impressoras do computador atual. NF futura exige integração fiscal própria, fora deste escopo.

Fontes primárias verificadas em 2026-10-09:
- https://github.com/ElginDeveloperCommunity/Impressoras (documentação do fabricante; drivers i9 e pacote serial virtual Windows 11).
- https://d2u2qhufg0q9tn.cloudfront.net/assets/arquivos/imgCard_3969ab8d-70ab-4b53-ac90-d84cc55ddd70_L%C3%A2mina%20Impressora%20i9%20-%20Elgin.pdf (Elgin: USB, papel 80 mm, térmica, ESC/POS).
- https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/documentos-tecnicos/cnpj/manual-dv-cnpj.pdf (DV por ASCII menos 48, módulo 11).
- https://www.nfe.fazenda.gov.br/portal/perguntasFrequentes.aspx?tipoConteudo=auR4yGlWmRY%3D (integração/assinatura/autorização fiscal separadas da impressão).
- `convex/operations/financeHelpers.ts`, `finance.ts`, `financeContracts.ts`, `changesHelpers.ts`, `src/pages/operations/PaymentControl.tsx`: fonte única do pedido e dos recebimentos.
