# DEC-ERP-705 — Permissões unificadas e ações da ficha do colaborador

Aprovação explícita: “implemente! mas redefinir pin nao pode fzer parte da edicao do colaborafor? ativar e desativar pode ser a chave liga desliga no usuario, gostrei.”

Referência [Permissões antes e depois](../../../dist-ssr/visualize/permissoes-antes-e-depois.html). A última instrução substitui o menu de ações mostrado na prévia por Redefinir PIN na edição do cadastro e pela chave diretamente na ficha.

- O escudo abre a mesma edição da aba Permissões. Os vínculos operacionais e as autorizações extras continuam obedecendo às regras vigentes para a unidade.
- Uma escolha por lote concede ou remove uma permissão no setor principal selecionado ou na unidade em uso. A revisão lista as pessoas que terão alteração. A aplicação revalida o alcance e preserva os demais acessos.
- A chave exige confirmação para desativar e respeita os bloqueios de conta própria e de gestão de perfis proprietários. A redefinição de PIN permanece individual.
