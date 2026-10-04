# DEC-CATALOGO-199 — Fonte de aprovação

Conversa local de 2026-10-03, após a DEC-CATALOGO-198.

O usuário esclareceu que gostaria de tirar os rótulos Nome e Celular acima das caixas, para deixar o formulário mais enxuto. A proposta apresentada foi retirar esses rótulos visíveis, mantendo o convite Informe seu nome e celular., os exemplos Seu nome e (69) 99999-9999 dentro dos campos, o apoio Fique por dentro das promoções. e os botões. Os rótulos permaneceriam disponíveis apenas para leitores de tela.

O usuário aprovou: “implemente”.

Escopo: somente os dois textos dos rótulos de CustomerPanel para o visitante. Usar sr-only nos spans, mantendo label/htmlFor, ids, placeholders e demais atributos dos inputs. Preservar posição abaixo do ícone, título, convite, apoio, Salvar/Agora não, foco, armazenamento e validação existentes. Sem backend, mensagens, inscrições ou alteração da Área de Membros.

Evidência local: src/pages/catalog/page.tsx, ramo if (!customerName) da função CustomerPanel, labels ligados aos ids catalog-customer-name e catalog-customer-phone.
