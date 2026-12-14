# DEC-CATALOGO-398 — Nome fixo para o preview local no celular

Status: approved_later. Data: 20/10/2026.

## Fonte humana verificável

O usuário pediu uma alternativa para manter o link do celular fixo, sem acesso administrativo ao roteador e com comunicação externa em espera. Foi proposta a publicação de um nome mDNS local, acompanhando mudanças de IP, com validação na rede e no celular.

Aprovação explícita nesta conversa: “Aprovado, configure o nome local fixo padaria.local e valide o acesso pelo celular, mantendo as permissões atuais e a comunicação externa em espera.”

## Evidência local e alcance autorizado

- O preview existente atende em 0.0.0.0:5173. vite.config.ts já permite hosts locais e encaminha /__convex ao backend local. src/components/providers/convexUrl.ts mantém o backend na mesma origem em desenvolvimento. Esses arquivos não precisam de alteração.
- Wi-Fi atual: interface 12, IPv4 192.168.1.136/24, gateway 192.168.1.1, DHCP habilitado. O IP anterior informado ao celular mudou quando a rede mudou. Não fixar IP manualmente nem alterar roteador, DNS da rede ou permissões de firewall.
- O Windows possui APIs nativas DNS-SD/mDNS. Priorizar DnsServiceRegister com unicastEnabled=false e hostname padaria.local. Se o mecanismo nativo não publicar esse nome, usar apenas um anunciante mDNS local do mesmo usuário, sem dependências baixadas, com conflito de nome detectado, IP atualizado e limitação ao enlace local. Não publicar DNS externo, túnel, HTTPS, hospedagem ou push.
- Configurar inicialização no login do usuário, sem elevar privilégios, com processo oculto, logs locais, prevenção de duplicação e comando de parada/remoção. Isso não inicia comunicação externa nem altera funções, sessões, credenciais, banco de dados ou autorização dos operadores.
- O endereço continua usando a porta do preview: http://padaria.local:5173. O computador deve permanecer ligado com o preview ativo, e o celular deve estar na mesma rede Wi-Fi. A origem com nome é diferente da origem com IP: o navegador pode pedir novo login, mantendo as mesmas autorizações.

## Fontes técnicas verificáveis

- Microsoft: https://learn.microsoft.com/en-us/windows/win32/api/windns/nf-windns-dnsserviceregister — registro vinculado ao processo, callback assíncrono e remoção no encerramento.
- Microsoft: https://learn.microsoft.com/en-us/windows/win32/api/windns/ns-windns-dns_service_register_request — InterfaceIndex, credenciais não utilizadas, unicastEnabled=false para mDNS.
- Microsoft: https://learn.microsoft.com/en-us/windows/win32/api/windns/nf-windns-dnsserviceconstructinstance — nome de serviço, hostname e endereço IPv4.
- RFC 6762: https://www.rfc-editor.org/rfc/rfc6762.html — domínio .local, UDP 5353, consultas legadas/unicast, conflitos, anúncio e troca de endereços no enlace.
- Android: https://source.android.com/docs/core/ota/modular-system/dns-resolver — suporte do resolvedor a nomes .local; validação física ainda necessária para a versão/rede do usuário.

## Validação e preservação

Registrar baseline antes da implementação. Validar resolução mDNS por cliente independente, HTTP do frontend e proxy do backend pelo nome, troca de endereço na lógica do serviço, ausência de sobrescrita de outro anunciante, inicialização e parada idempotentes. Executar npm run guard:all. Registrar limitações reais e pedir ao usuário a abertura no celular físico; teste em computador ou viewport móvel não comprova acesso no aparelho.

Preservar todas as alterações anteriores, dependências, arquivos de aplicação, configuração, env, banco e operadores. Sem staging, commit ou push.
