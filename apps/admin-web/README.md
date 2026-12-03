# Hope Admin · Painel administrativo

Na raiz do monorepo, instale as dependências e execute:

```shell
npm run dev --workspace @hope/admin-web
npm run build --workspace @hope/admin-web
```

Use `.env.example` para criar `apps/admin-web/.env.local`. Configure um app Web no Firebase com login por e-mail/senha, App Check com reCAPTCHA Enterprise e o domínio do painel autorizado. Use `/api/v1` para uma API no mesmo domínio. Se usar uma API separada, configure `VITE_API_URL` com o endereço incluindo `/api/v1` e autorize a origem do Vite ou do painel no `ADMIN_WEB_URL` da API.

Para testar localmente, o exemplo já aponta para os emuladores do projeto `demo-hope-app`. Ative `APP_CHECK_EMULATOR_BYPASS=true` somente no ambiente de Functions emulado. O painel usa o Auth Emulator apenas no Vite em desenvolvimento, com Auth e API no loopback de um projeto demo.

O login no Firebase não concede acesso por si só: a API valida o App Check, o ID token e o vínculo administrativo em `/auth`. Contas são provisionadas pelo procedimento administrativo do projeto, não pela interface. A tela de notificações envia apenas sob ação explícita; não há disparo automaticamente vinculado a alterações de conteúdo.

## Uso no celular

- Abra o endereço HTTPS do **painel**, não o link público do Hope. Na tela de login ou no menu, toque em **Instalar Hope Admin** e siga as instruções do iPhone ou Android. O ícone do painel tem um escudo; o app dos membros não muda.
- Na visão geral do celular, use **Novo aviso**, **Novo evento** ou **Hopiou**. As ações aparecem somente para quem já tem acesso àquela seção. Os registros viram cartões em telas estreitas; no computador continuam em tabelas.
- A instalação não cria conta, não libera permissões e não disponibiliza conteúdo administrativo offline. O service worker do painel não intercepta nem armazena requisições.
