# Login Geral ? Estrutura Oficial

Tela: `Login Geral`

Objetivo:
Permitir acesso rapido de operadores internos por ID + PIN, com padrao visual e comportamental reutilizavel para todo o ERP Alvorada.

Referencia visual:
Esta tela segue o `RondonIA Visual Language` definido em `docs/padroes/RondonIA-Visual-Language.md`.

Componentes principais:
- Logo oficial da marca
- Campo `Usuario`
- Campo `Senha/PIN`
- Botao `Entrar`
- Link `Esqueci a senha`
- Modal `Redefinir PIN`
- Rodape com assinatura da empresa/app
- Alternancia claro/escuro

## Campo Usuario

Padrao oficial: `ID + Nome`

Componente reutilizavel:
`OperatorIdField`

Aplicado em:
- Login Geral
- Modal Redefinir PIN
- futuros campos elegiveis de identificacao de operador

Estados do campo:

1. Entrada / edicao:
- Campo vazio ou em edicao.
- Mostra apenas o ID.
- ID centralizado.
- Campo totalmente editavel.
- Exemplo: `001`

2. Validacao automatica:
- Ao completar o tamanho configurado do ID:
  - valida automaticamente o operador;
  - exibe `001 | Gerente`, se valido;
  - move o foco automaticamente para o campo seguinte.

3. Validado:
- Exibe dentro do mesmo campo:
  `001 | Gerente`
- ID fica em bloco curto a esquerda.
- Nome aparece a direita.
- O nome nao faz parte do valor do input.

4. Reedicao:
- Ao clicar/tocar em qualquer area interna do campo:
  - esconde o nome;
  - mostra apenas o ID;
  - centraliza o ID;
  - foca o input;
  - permite alteracao imediata.

5. Confirmacao:
- Ao pressionar Enter, Tab ou sair do campo:
  - valida novamente;
  - se valido, exibe `ID | Nome`;
  - se Enter, avanca para o proximo campo.

6. Alteracao de ID:
- Ao alterar o ID:
  - remove imediatamente o nome antigo;
  - recalcula quando completar o tamanho configurado do ID, Enter, Tab ou blur;
  - se invalido, exibe erro claro.

## Campo Senha/PIN

Comportamento:
- Campo numerico com tamanho configurado do PIN.
- Valor centralizado.
- Botao de mostrar/ocultar PIN.
- O botao do olho fica posicionado a direita e nao interfere no centro visual do PIN.
- Apos erro:
  - limpa o PIN;
  - mantem o ID preenchido;
  - permite nova tentativa sem redigitar o usuario.

## Fluxo Principal

1. Operador abre a tela.
2. Digita ID, exemplo `001`.
3. Ao completar o tamanho configurado do ID:
   - sistema valida;
   - mostra `001 | Gerente`;
   - move foco para senha/PIN.
4. Operador digita PIN.
5. Pressiona Enter ou clica em `Entrar`.
6. Se correto:
   - entra no Dashboard.
7. Se incorreto:
   - mostra erro;
   - limpa apenas o PIN;
   - mantem ID disponivel.

## Modal Redefinir PIN

Acesso:
`Esqueci a senha`

Campos:
- Usuario
- Novo PIN
- Confirmar PIN
- Botao `Solicitar`

Campo Usuario:
- Usa o mesmo padrao `OperatorIdField`.
- Ao completar o tamanho configurado do ID:
  - valida operador;
  - mostra `001 | Gerente`;
  - move foco para `Novo PIN`.

Novo PIN:
- Numerico.
- Usa o tamanho configurado do PIN.
- Botao mostrar/ocultar.

Confirmar PIN:
- Numerico.
- Usa o tamanho configurado do PIN.
- Botao mostrar/ocultar.

Envio:
- So permite solicitar se:
  - ID valido;
  - Novo PIN tem o tamanho configurado do PIN;
  - Confirmacao e igual ao Novo PIN.

Mensagem:
- Apos envio, operador aguarda aprovacao do gerente.

## Regras de UX

- Campo nunca pode parecer bloqueado.
- Nome nunca e valor editavel do input.
- Clicar em qualquer area do campo ativa edicao.
- Ao alterar ID, nome antigo some imediatamente.
- Foco deve avancar naturalmente.
- Visual deve transmitir produto premium, simples e operacional.
- Sem excesso de instrucoes visiveis.
- A experiencia deve ser rapida para uso em balcao/caixa.

## Identidade Visual

A identidade visual da tela e parametrizada pelo DNA da marca do projeto.

Elementos parametrizados:
- logo;
- paleta de cores;
- tipografia;
- fundo;
- assinatura/rodape;
- comportamento visual nos temas claro e escuro.

Regras:
- A logo deve ser o asset oficial definido no DNA da marca.
- A paleta deve seguir as cores institucionais parametrizadas.
- A tipografia deve seguir o sistema tipografico da marca.
- O fundo deve respeitar a atmosfera visual definida para a marca, incluindo variacao claro/escuro quando aplicavel.
- Nao duplicar subtitulos ou elementos de marca ja presentes no asset oficial.

## DNA Alvorada v1 aplicado

Modo dia:
- Plano 0 / Fundo: Pantone 474 C `#F3C4A2`
- Campos: derivado do Pantone 474 C `#F6D0B4`
- Foco: derivado elevado do Pantone 474 C `#F8DCC8`
- Texto: Pantone 3995 C `#685C20`
- Acao: Laranja Alvorada `#F04A2A`

Modo noite:
- Plano 0 / Fundo: Pantone 3995 C `#685C20`
- Campos: derivado do Pantone 3995 C `#756C2C`
- Texto: Pantone 474 C `#F3C4A2`
- Acao: Laranja Alvorada `#F04A2A`

Botao principal:
- Presenca por cor, contraste e hierarquia.
- Sem sombra difusa externa.
- Sem glow.
- Sem efeito spray.
- Inativo com aproximadamente 75% de opacidade.

## Legibilidade e recuperacao — DEC-CATALOGO-305

- ID e PIN usam `font-sans`, com Poppins e os fallbacks internos definidos em `src/index.css`, e numerais tabulares.
- O login geral conserva sua marca, dimensoes, espacamentos, centralizacao dos campos, temas e regras de acesso.
- `Esqueci a senha` abre `Redefinir PIN` em `OperationalDialog`, com superficie e tipografia canonicas do catalogo, `OperatorIdField`, `Input` e `Button` existentes.
- O painel acompanha o tema claro/noite e o viewport; fechamento, foco e rolagem seguem o dialogo operacional canonico.
- ID de tres digitos, PIN de quatro digitos, mostrar/ocultar, confirmacao igual e aprovacao do gerente permanecem obrigatorios.

## Proporcao e preenchimento automatico — DEC-CATALOGO-306

- ID e PIN, incluindo o painel de recuperacao, usam a escala interna de 16 px, peso normal, numerais tabulares e espacamento discreto de `0.08em`. Esta correcao substitui o tamanho e o espacamento anteriores mantidos na DEC-305.
- A classe compartilhada `login-credential-input` preserva o fundo neutro dos campos quando o navegador preenche automaticamente: `--rvl-plan-1` para a superficie e `--rvl-text` para texto/cursor, acompanhando dia/noite.
- A correcao de preenchimento aplica-se apenas aos campos de credenciais; a selecao de texto e as regras de acesso permanecem iguais.
- Altura de 44 px, layout ID/nome, marca e painel canonico de recuperacao sao preservados.

## Alternancia de modo — DEC-CATALOGO-399

- Somente no login geral, o canto superior direito oferece alternancia direta claro/noite, sem abrir menu de aparencia ou zoom.
- Usar Button canonico com area de toque de 44 px, simbolo de lua no modo claro e de sol no modo noite, e identificacao acessivel Alternar tema.
- Reutilizar o provedor de tema atual. As outras telas conservam Aparencia e zoom; autenticacao, recuperacao, permissoes e preferencias de escala permanecem iguais.

## Centro visual — DEC-CATALOGO-400

- Elevar em 32 px somente o conjunto marca, campos e acoes do formulario, nos modos dia e noite, conforme a opcao Centro visual aprovada.
- Conservar os tamanhos e espacamentos internos existentes. Nao deslocar cada elemento individualmente.
- Botao de modo, rodape, animacao de entrada, autenticacao, recuperacao, preferencias e permissoes permanecem com suas configuracoes atuais.

## Marca e teclado — DEC-CATALOGO-401

- Com teclado aberto nas credenciais do login geral, o conjunto acompanha a area visivel, com margem de 12 px e rolagem interna quando necessaria. A marca oficial e a senha ficam juntas quando o espaco comportar ambos, sem reduzir dimensoes ou intervalos.
- Em areas menores, priorizar o campo em foco e permitir rolagem manual para a marca e as demais acoes. Nao mover o foco nem rolar a pagina inteira. A assinatura inferior fica oculta apenas enquanto o teclado ocupa a tela, evitando sobreposicao.
- Fechado o teclado, restaurar a geometria da DEC-CATALOGO-400, incluindo elevacao de 32 px, modo e rodape. Barra do navegador e zoom por gesto nao devem ativar a adaptacao como se fossem teclado.
- O modal Redefinir PIN conserva o tratamento proprio do OperationalDialog; suspender a adaptacao do formulario principal enquanto ele estiver aberto. Autenticacao, PIN, permissoes e comunicacao externa em espera permanecem iguais nos modos dia/noite.

## Arquivos Relacionados

Tela:
`src/pages/login/page.tsx`

Componente reutilizavel:
`src/components/ui/operator-id-field.tsx`

Branding:
`src/components/branding/AlvoradaLogo.tsx`
`src/assets/branding/alvorada-logo-oficial.svg`
`src/assets/branding/alvorada-icon-oficial.svg`


## Marca original oficial — DEC-CATALOGO-310

A marca completa e a solo seguem a identidade original fornecida pelo usuário. AlvoradaLogo.tsx importa os envelopes oficiais SVG que preservam as imagens originais, sem recomposição de fontes. O login mantém w-56 (224 px), quadro 1228×867 e todas as configurações atuais. Dia usa oliva #5d5822 e noite pêssego #fdc9ab. Consulte docs/padroes/MarcaAlvorada.md para os próximos usos; PNG v1 anteriores são somente históricos.
