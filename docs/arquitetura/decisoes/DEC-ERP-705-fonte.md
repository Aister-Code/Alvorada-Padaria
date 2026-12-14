# DEC-ERP-705 — Permissões unificadas e ações da ficha do colaborador

Aprovação explícita: “implemente! mas redefinir pin nao pode fzer parte da edicao do colaborafor? ativar e desativar pode ser a chave liga desliga no usuario, gostrei.”

Referência [Permissões antes e depois](../../../dist-ssr/visualize/permissoes-antes-e-depois.html). A última instrução substitui o menu de ações mostrado na prévia por Redefinir PIN na edição do cadastro e pela chave diretamente na ficha.

- O escudo abre a mesma edição da aba Permissões. Os vínculos operacionais e as autorizações extras continuam obedecendo às regras vigentes para a unidade.
- Uma escolha por lote concede ou remove uma permissão no setor principal selecionado ou na unidade em uso. A revisão lista as pessoas que terão alteração. A aplicação revalida o alcance e preserva os demais acessos.
- A chave exige confirmação para desativar e respeita os bloqueios de conta própria e de gestão de perfis proprietários. A redefinição de PIN permanece individual.

## Layout de Colaboradores e Permissões no Bloco 1

O usuário aprovou definitivamente a prévia móvel `dist-ssr/visualize/colaboradores-e-permissoes-bloco-1.html` e pediu a máscara brasileira no telefone do cadastro e da edição.

- Colaboradores mantém a busca junto de Novo operador. Unidade, Situação e Cargo ficam na mesma linha. Cada ficha mostra nome, código, cargo, situação e os atalhos permitidos. Ativar e desativar exigem confirmação. Redefinir PIN continua dentro da edição.
- Telefone usa teclado de telefone, exemplo discreto e máscara progressiva `(99) 99999-9999`. Números nacionais de 10 dígitos mantêm o formato de telefone fixo. Um telefone legado que não foi editado é preservado no salvamento.
- Permissões permite escolher a unidade e o colaborador na mesma linha, com opções agrupadas pelo cargo principal. Os switches individuais de funções e Operação Enxuta seguem a unidade escolhida e a DEC-ERP-701. Postos, comunicação, pedidos e autorizações extras continuam disponíveis em Outras permissões. A edição em lote por setor e unidade mantém a revisão dos nomes.
