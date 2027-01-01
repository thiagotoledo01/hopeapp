# Configurar o Hope App no Supabase

O Supabase fornece **PostgreSQL e Auth**. O app e o painel continuam usando a **Hope API** para conteúdos, perguntas, sugestões, Hopiou e permissões. Você precisa hospedar a API Node.js separadamente em produção: **a URL do Supabase não é a URL da Hope API**. Para a primeira configuração, não é necessário Docker nem um emulador Firebase.

## 1. Crie um projeto de homologação

1. Em [supabase.com/dashboard](https://supabase.com/dashboard), crie ou escolha uma organização. Clique em **New project**.
2. Dê um nome como `hope-homologacao`, escolha uma região próxima da API e guarde a senha do banco em um gerenciador. Não use essa senha nos apps.
3. Depois da criação, abra **API Keys** nas [configurações do projeto](https://supabase.com/dashboard/project/_/settings/api-keys). Copie também a **Project URL** pelo diálogo **Connect** ou pela configuração de API.

| Informação | Destino |
|---|---|
| Project URL `https://<ref>.supabase.co` | API, painel e mobile |
| **Publishable key** (`sb_publishable_…`) | Somente a chave pública nos apps |
| **Secret key** (`sb_secret_…`) | Só no servidor, para operações administrativas de Auth |
| URI PostgreSQL do papel `hope_backend` | Só no servidor |

Não coloque chaves secretas, `service_role` ou senhas em `VITE_*`, `EXPO_PUBLIC_*`, Git ou mensagens. A chave pública não concede acesso administrativo.

## 2. Configure o Supabase Auth

1. Em **Authentication**, mantenha habilitado só **Email** para as contas administrativas. Desative **Allow new users to sign up**, **anonymous sign-ins** e os provedores que não serão usados.
2. Em **Authentication → URL Configuration**, defina **Site URL** para a origem do painel. Em homologação local use `http://127.0.0.1:5173`; inclua `http://127.0.0.1:5173/recuperar` em **Redirect URLs**. Na produção use a origem HTTPS real e cadastre exatamente `https://SEU_PAINEL/recuperar`, sem curingas. Se usar `localhost`, registre a variante separadamente.
3. Em **Email Templates → Reset Password**, mantenha o link oficial `{{ .ConfirmationURL }}` e adapte o texto para português. Não substitua o link por uma URL solta. Configure [SMTP próprio](https://supabase.com/docs/guides/auth/auth-smtp) antes de enviar a endereços do grupo; o serviço de e-mail padrão tem restrições e não é adequado para produção.
4. Adote política de senha de pelo menos 12 caracteres. Não crie usuários para membros. Provisione a primeira conta pelo passo 5; a criação pelo painel administrativo continua disponível quando o cadastro público está desativado.

## 3. Aplique a migração SQL e configure o banco

1. No **SQL Editor** do projeto, abra uma nova consulta, cole o conteúdo integral de [`supabase/migrations/202611280001_hope.sql`](../supabase/migrations/202611280001_hope.sql) e execute **Run** uma vez. Para projetos mantidos via CLI, o equivalente é vincular o projeto e executar `supabase db push`. Use **um** método por ambiente, ou registre o histórico da migração antes de alternar.
2. A migração cria `hope_private.documents`, índices, RLS e o papel `hope_backend`. **Não adicione `hope_private` aos schemas expostos** na Data API. Nenhum app consulta essa tabela diretamente; não conceda acesso a `anon` ou `authenticated`.
3. Crie o login técnico do papel `hope_backend` **sem colar uma senha no SQL Editor**. Instale as ferramentas de linha de comando do PostgreSQL. Abra **Connect** no painel do Supabase e escolha **Direct** (IPv6) ou **Session pooler** (IPv4). Copie o host, porta, banco e usuário administrativos dessa opção. Baixe a CA em **Database Settings → SSL Configuration**. No PowerShell:

   ```powershell
   $env:PGSSLMODE = 'verify-full'
   $env:PGSSLROOTCERT = 'C:\caminho\certificado-do-projeto.crt'
   psql -h HOST_DO_CONNECT -p 5432 -U USUARIO_ADMIN_DO_CONNECT -d postgres -W
   ```

   Dentro do `psql`, habilite o login e informe uma **outra senha forte** no prompt de `\password`:

   ```sql
   alter role hope_backend login;
   grant connect on database postgres to hope_backend;
   ```

   ```text
   \password hope_backend
   \q
   ```

4. No `DATABASE_URL` da API, use o mesmo host e porta da opção escolhida, mas com o **login restrito** e sua senha:

   ```text
   Direto:         postgresql://hope_backend:SENHA_CODIFICADA@HOST_DO_CONNECT:5432/postgres
   Session pooler: postgresql://hope_backend.REF_DO_PROJETO:SENHA_CODIFICADA@HOST_DO_CONNECT:5432/postgres
   ```

   Faça *percent-encoding* da senha se contiver `@`, `#`, `/`, `%` ou outros caracteres reservados. Não inclua parâmetros `sslmode` ou `sslrootcert` na URI da Hope API: o servidor aplica TLS com verificação e recebe a CA no `SUPABASE_DB_CA` (PEM; quebras podem ser escritas como `\n`). Para teste no terminal, também é possível definir `$env:SUPABASE_DB_CA = Get-Content -Raw 'C:\caminho\certificado.crt'`.
5. Habilite **Supabase Cron** (`pg_cron`) na área de integrações e aplique [`supabase/cron.sql`](../supabase/cron.sql) pelo SQL Editor. Confira se o job `hope-expiration-hourly` aparece no Cron. Ele remove registros técnicos e editoriais vencidos; a API já não permite usar referências vencidas, mesmo antes da limpeza física.

## 4. Configure e inicie a Hope API

Com Node.js 22 instalado, execute na raiz do projeto:

```powershell
npm.cmd ci
Copy-Item functions/.env.supabase.example functions/.env.supabase
```

Preencha `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `RATE_LIMIT_SECRET` e, se necessário, a CA. Gere um segredo aleatório de 32 bytes no gerenciador de segredos; use 64 caracteres hexadecimais ou base64 equivalente. Em homologação inicial, mantenha `WHATSAPP_MODE=manual`. `ADMIN_WEB_URL` contém origens exatas; em produção remova `localhost` e use só os domínios autorizados.

```powershell
npm.cmd run api:supabase:build
npm.cmd run api:supabase
```

Abra `http://127.0.0.1:8080/api/v1/health` e `http://127.0.0.1:8080/api/v1/docs`. A inicialização falha se a conexão não usar o papel `hope_backend` ou se a migração estiver ausente. Não execute o Firebase Emulator na mesma porta ao usar o Supabase.

## 5. Provisione a equipe administrativa

Em outro terminal, na raiz:

```powershell
$env:HOPE_ADMIN_THIAGO_EMAIL = Read-Host 'E-mail de Thiago'
$env:HOPE_ADMIN_RODRIGO_EMAIL = Read-Host 'E-mail de Rodrigo'
$env:HOPE_ADMIN_ALICE_EMAIL = Read-Host 'E-mail de Alice'
$env:HOPE_ADMIN_MARINA_EMAIL = Read-Host 'E-mail de Marina'
npm.cmd run admin:supabase -- provisionar
```

O script cria Thiago, Rodrigo, Alice e Marina no Supabase Auth com senhas aleatórias, vincula os registros da Hope API e concede superadmin ao Thiago. Para provisionar **somente o Thiago**, configure `HOPE_ADMIN_THIAGO_EMAIL` e use `npm.cmd run admin:supabase -- inicial`; depois adicione os outros no painel desktop. Se as quatro contas já existirem, **não rode o provisionamento novamente**.

A criação não dispara e-mail. Cada pessoa usa **Esqueci minha senha** para definir sua primeira senha. Em ambiente local, o link `/recuperar` precisa ser aberto no computador que está rodando o painel; para uso remoto, hospede o painel por HTTPS e ajuste as URLs permitidas. A resposta de recuperação não deve divulgar quais e-mails estão cadastrados.

Se o processo parar depois de criar alguns usuários, confira cada registro em Auth e no banco; não conceda permissões manualmente a contas de origem duvidosa nem execute o provisionamento às cegas. Para contas já provisionadas, use `npm.cmd run admin:supabase -- desativar UID`, `ativar UID` ou `revogar UID`. A revogação da Hope API invalida sessões anteriores pelo horário original de criação da sessão, inclusive se renovarem o JWT.

### Gestão pelo painel desktop

Entre como superadministrador e abra **Gestão → Administradores**. Use **Novo administrador** para cadastrar nome, e-mail, papel e permissões. Para editar ou excluir, abra o registro pelo ícone de lápis. Alterar o e-mail invalida o acesso anterior; o titular deve redefinir a senha pelo novo endereço. A conta inicial e a própria conta não podem ser editadas ou excluídas pelo CRUD. Reatribua eventos futuros antes de excluir um responsável. O painel não cria contas de membros.

## 6. Configure o painel e o mobile

Crie ou atualize os arquivos abaixo. Se já existirem `.env` locais, compare antes de sobrescrever.

```powershell
Copy-Item apps/admin-web/.env.supabase.example apps/admin-web/.env
Copy-Item apps/mobile/.env.supabase.example apps/mobile/.env
```

1. Preencha as variáveis de Project URL e Publishable key nos dois. O painel usa `VITE_API_URL`; o mobile usa `EXPO_PUBLIC_API_URL`. Ambas devem terminar em `/api/v1`.
2. No mobile, `EXPO_PUBLIC_AUTH_RESET_URL` aponta para a página `/recuperar` do painel. No emulador Android troque `127.0.0.1` da **API Hope** por `10.0.2.2`. Em aparelho físico, use a API de homologação por HTTPS. A Project URL real do Supabase continua igual.
3. Abra os clientes:

   ```powershell
   npm.cmd run dev --workspace @hope/admin-web
   npm.cmd run start --workspace @hope/mobile
   ```

4. Teste: o membro entra sem cadastro; um administrador consegue solicitar recuperação, entrar, publicar um aviso e sair; uma conta Auth sem permissão é recusada. Uma conta com `presencas` consegue validar um Hopiou e ver o contador. Não valide apenas `/health` para considerar o ambiente pronto.

## 7. WhatsApp, deploy e cuidados

- **Manual:** no SQL Editor, a equipe autorizada pode criar um documento `integracoes_whatsapp` pela consulta abaixo. Use o UID do responsável em **Authentication → Users**, e coloque só o número administrativo internacional. Não cole dados de participantes.

  ```sql
  insert into hope_private.documents (collection, id, body)
  values ('integracoes_whatsapp', 'UID_DO_RESPONSAVEL',
          jsonb_build_object('ativo', true, 'modo', 'manual', 'numero', 'NUMERO_ADMINISTRATIVO'))
  on conflict (collection, id) do update set body = excluded.body;
  ```

  O rodízio obrigatório entre Marina, Alice e Beatriz fica em `configuracoes/whatsapp_atendentes`. Prefira **Table Editor → `hope_private` → `documents`** para preencher os números em particular, conforme [Fila de atendentes](WHATSAPP_ATENDENTES.md). O número do vínculo acima é opcional no modo manual e fica reservado para testes locais.

- **Oficial:** habilite Meta Cloud API, configure também `wabaId` e `phoneNumberId` no documento acima, declare `META_APP_SECRET` e `META_WEBHOOK_VERIFY_TOKEN` no servidor e ajuste `WHATSAPP_MODE=oficial`. A callback é `https://SUA_HOPE_API/api/v1/webhooks/whatsapp`. O [guia da Meta](CONFIGURACAO_WHATSAPP.md) continua útil para WABA e webhook; ignore os passos específicos do Firestore/Cloud Functions e use este tutorial para armazenamento e deploy.
- **Deploy:** hospede o Node 22 em um serviço com egress PostgreSQL e HTTPS; há [`functions/Dockerfile.supabase`](../functions/Dockerfile.supabase) para build a partir da raiz (`docker build -f functions/Dockerfile.supabase -t hope-api .`). Defina as variáveis no gerenciador de segredos e `HOST=0.0.0.0` no contêiner. Publique `apps/admin-web/dist` em um host estático com fallback SPA, inclusive para `/recuperar`. Configure os apps para HTTPS antes de gerar o build de distribuição.
- **Proteção:** neste modo não há Firebase App Check. O limite de envios continua na API; ajuste a confiança em proxies somente depois de verificar a topologia, e avalie limites de borda/WAF para largura de banda e leituras públicas. Atestação móvel não tem substituto automático. Para avisos e lembretes remotos do PWA, configure [Web Push](PILOTO_PWA.md). Lembretes locais do app nativo continuam disponíveis.
- **Dados antigos:** nada é copiado automaticamente. Se houver dados reais, separe um ambiente, inventarie e exporte apenas conteúdo autorizado. Reprovisione administradores e remapeie seus UIDs em eventos e integrações; mantenha códigos e contadores verificados. Não migre sessões, tokens, webhooks, mensagens ou dados transitórios. Corte os clientes somente após confirmar a nova base.
- **Custos:** revise o plano e limites de banco, armazenamento, egress e backups do Supabase. Hospedagem da API, SMTP e Meta podem ter custos próprios.

### Teste do Hopiou manual

1. Confira `WHATSAPP_MODE=manual` na Hope API e o vínculo ativo do responsável com um número autorizado para testes. Não use números de membros para configurar a integração.
2. No painel, crie ou edite um evento de teste futuro. Deixe **Publicado**, habilite a confirmação, selecione o administrador vinculado e anote o contador inicial.
3. No app, sem login, abra o evento na **Agenda** e toque em **Confirmar pelo WhatsApp**. Envie a mensagem pré-preenchida apenas ao número autorizado. Não copie o nome, número ou texto completo da conversa para o painel.
4. No painel, entre com uma conta que tenha a permissão `presencas` e vá em **Hopiou! (Presenças) → Registrar presença**. Informe o código do evento e cole apenas a referência temporária. Antes de verificar no app, registre a mesma referência outra vez: o total deve continuar apenas uma unidade acima do inicial.
5. No app, toque em **Verificar confirmação** e confira **Presença confirmada**. Ao terminar, arquive o evento de teste.

### Testes locais sem projeto real

`npm.cmd run test:supabase` aplica a migração num PostgreSQL embutido (PGlite), verifica o bloqueio de acesso direto, o rollback, publicação, expiração e confirmação manual. Não testa o Auth gerenciado, o envio de e-mails ou a conexão TLS com o Supabase real. Para testes mais próximos da produção, o [Supabase CLI](https://supabase.com/docs/guides/local-development) com Docker pode usar `supabase/config.toml`; nesse caso configure o login `hope_backend` depois da migração e use os valores de `supabase status`.

Referências oficiais: [conexões PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres), [configuração de URLs de Auth](https://supabase.com/docs/guides/auth/redirect-urls), [sessões](https://supabase.com/docs/guides/auth/sessions), [API keys](https://supabase.com/docs/guides/api/api-keys) e [Cron](https://supabase.com/docs/guides/cron).
