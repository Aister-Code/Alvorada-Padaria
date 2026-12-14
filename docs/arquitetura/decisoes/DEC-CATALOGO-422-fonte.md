# DEC-CATALOGO-422 — Entrada livre e autorizações imediatas

Status: approved_later. Data: 21/10/2026. Complementa DEC-CATALOGO-421; substitui sua apresentação de chegada rotineira sobreposta.

## Fonte humana verificável

Nesta conversa, o usuário perguntou se era possível cancelar a tela de novas pendências na entrada do gerente ou outro responsável e encaminhar os avisos ao histórico. Foi apresentada a proposta: entrada direta no painel, sem modal/caixa automática; atualizações no histórico existente; tarefas pendentes no cartão; acesso discreto com quantidade; nenhuma ciência automática.

O usuário ressalvou a necessidade de autorização imediata para quem atende uma mesa. Foi apresentada a proposta: alerta compacto sobre a tela atual, sem abrir janela; solicitante e assunto; Analisar abre o controle existente com motivo, valores e aprovação/recusa; solicitante acompanha a resposta; responsável usa o próprio acesso sem compartilhar senha; contador permanece até decidir; resposta e autoria ficam no histórico.

A aprovação foi: “entendi, fica bom sim, inclusive o alerta vibracional é mais eficiente que o sonoro, mas nao exclue o sonoro qndo estiver configurado no celular. implemente por favor, mas olhe como esta a tela atualmente no print, parace haver duplicidade de a corrigr”.

Evidência do problema visual: `C:/Users/aiste/AppData/Local/Temp/codex-clipboard-ea000108-c2b4-4c24-b01e-eab1dc906b9d.jpg`. Mostra duas linhas “A corrigir: Teste” no mesmo pedido e uma caixa de pendências sobreposta ao diálogo.

## Aplicação aprovada

- Entrada livre de modal/caixa automática de novidades. Acesso voluntário discreto às ações pendentes; informação rotineira disponível no histórico existente sem marcar ciência, arquivar, resolver ou reescrever fatos.
- Autorizações factualmente pendentes avisam imediatamente, com contador, solicitante/assunto e Analisar. Apenas destinatários já autorizados recebem os dados. Analisar abre a decisão canônica; não aprova nem pede credenciais de terceiros.
- Reutilizar os fluxos de solicitação, PIN, alteração de pedido, retorno e cancelamento que já existem, preservando versões, unidade, responsável, motivo e validação no servidor. Não transformar solicitação administrativa genérica em permissão comercial permanente.
- Priorizar vibração com suporte e interação admitidos pelo navegador. Permissão de aviso nativo é pedida somente no clique explícito de ativação. O aviso nativo preserva som/configuração do celular, sem forçar áudio sobre modo silencioso. Não repetir pulsos por renderização, revisões da mesma pendência ou ao abrir o painel com estoque antigo. O indicador visual persiste.
- Resumir motivos de correção iguais no mesmo pedido, oferecendo um acesso ao fluxo canônico. Correções distintas continuam nos controles e no histórico; nenhum registro é excluído, reconhecido ou resolvido pela deduplicação visual.
- Evitar sobreposição do disparador ao modal e usar o mecanismo canônico de aviso persistente para alertas urgentes, inclusive quando há outro diálogo aberto. Mesmos componentes dia/noite.
- Configuração de disponibilidade/substitutos continua manual conforme DEC421. Esta tarefa não ativa ponto, push externo de autorização com aplicativo fechado, nem modifica credenciais ou pedidos reais. O aviso nativo aqui depende da página conectada e da permissão do aparelho.

## Fontes técnicas locais e limites de plataforma

AdministrativeArrivalNotice/Placement, AdministrativeInbox/MessageDetail, OperationalViewport/PersistentNotice, OrderCancellationNotice, OrderChanges, administração central e contratos existentes; controles Button, Switch e OperationalDialog canônicos.

Vibração depende de ativação e visibilidade/suporte: https://www.w3.org/TR/vibration/ . O aviso nativo usa a preferência padrão do aparelho, sem silenciamento imposto: https://notifications.spec.whatwg.org/ .

Baseline anterior à implementação em `C:/Users/aiste/AppData/Local/AlvoradaERP/qa422/task-start.json`; contrato anterior preservado no mesmo diretório. Sem staging, commit ou push.
