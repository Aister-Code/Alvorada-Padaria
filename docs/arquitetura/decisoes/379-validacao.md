# Validação DEC-CATALOGO-379

Escopo aprovado: avisos e chat; card e operação de Encomendas em Grade/Lista e dia/noite. Autorizações anteriores mantidas. Fontes e aprovação em DEC-CATALOGO-379-fonte.md.

## Resultado funcional

- Faixa agregada retirada de App; Pendências, chegadas que exigem atendimento, cancelamentos e estornos preservados.
- Conversa única na extrema direita do nome; alerta continua após abrir/ler, até conclusão real do atendimento. Divisórias anteriormente aprovadas preservadas.
- Encomendas no painel do gerente, tom próprio, contagem por prazo, filas e busca por nome/celular/número; duas colunas e expansão em largura inteira na Grade, Lista canônica.
- Cadastro com cliente identificado, prazo de Rondônia, entrega/retirada, produtos e escolhas existentes; preços resolvidos no servidor. Peso preserva unidade e precisão do catálogo.
- Confirmar agenda sem antecipar a produção. Iniciar preparo envia ao posto cadastrado, com especificações e referência fotográfica, sem política nova de roteamento ou preço.
- Sinal/saldo derivados do financeiro existente; pagamento antecipado não encerra preparo. Prontas seguem conferência e recebimento físico existentes; conclusão exige entrega/retirada e fechamento financeiro.
- Fotos vinculadas ao pedido, com autor/hora, validação de conteúdo, limite e gravação idempotente. Nenhum identificador de arquivo arbitrário é aceito do navegador.
- Chat de encomenda depende do vínculo privado entre cadastro e contexto do cliente. Telefone igual não autoriza outra sessão. Cliente acompanha a conversa pela Ajuda/conversas do ERP; cadastro sem contexto vinculado não ganha associação fictícia.

## Evidências isoladas

Diretório: C:/Users/aiste/.codex/visualizations/2026/10/03/01a10295-f249-7651-98a5-df29658498b8/qa379.

- Suíte de interface: 155 testes aprovados (ui-tests.json).
- Regressão backend: 99 testes aprovados (backend-tests.json); casos adicionais e versão final da Encomendas em backendItem-tests.json.
- Fluxos completos por retirada e delivery, sinal parcial, quitação antecipada Matriz/Filial, concorrência/reenvio, prazo, preços, unidade, acesso, vínculo do chat e fotos com limpeza de arquivos de reenvio/limite.
- 76 cenas visuais com dados fictícios em 320/390/1280 px, dia/noite, Grade/Lista, expansão e cadastro; quatro verificações de confirmação única e alerta após abertura do chat (visual-proof.json). Nenhuma escrita de teste em pedidos reais.
- Tipagem frontend/backend, lint, formatação e build: resultados individuais em *-status.json. Revalidação do card após o ajuste de largura em uiCore-tests.json.

## Fechamento

Guard obrigatório npm run guard:all aprovado. Auditoria sem alterações fora do escopo ou em protegidos; staging vazio e branch/HEAD preservados. Usuários, sessões, funções, permissões, PINs e arquivos gerados não foram alterados.

Ativação concluída exclusivamente em http://127.0.0.1:3210, com codegen desativado e dry-run sem remoção de índices. Cópias completas, incluindo arquivos, em qa334/379-before-data.zip e qa334/379-after-data.zip. Os registros das 110 tabelas existentes e os arquivos foram preservados; adição esperada de encomendaReferencePhotos vazia e seu registro no catálogo de tabelas (data-proof.json). Nenhum pedido real usado em testes.

HTTP 200 em 127.0.0.1:5173 e 10.1.1.169:5173; módulo frontend atualizado e nova consulta backend presente, recusando acesso não autenticado (preview-proof.json). Sem commit ou push. Casos finais de backend: 16 aprovados; revalidação focal do card: 43 aprovados. Build, tipos frontend/backend, lint e formatação aprovados.

