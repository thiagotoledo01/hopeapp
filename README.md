# Hope App

Aplicativo do grupo católico Hope para Android e iOS, painel administrativo no app e na web, e Hope API em Node.js. A configuração atual usa **Supabase (Postgres e Auth)**. Membros acessam o conteúdo sem cadastro; o painel é restrito a contas provisionadas.

**Comece pelo [tutorial do Supabase](docs/CONFIGURACAO_SUPABASE.md)** para criar o projeto, aplicar SQL, provisionar contas e executar a API, o painel e o app. Abaixo fica o roteiro **legado** do Firebase, mantido para referência e transição. Não use as duas bases em paralelo para o mesmo ambiente.

## Estrutura

| Caminho | Finalidade |
| --- | --- |
| `apps/mobile` | Expo Router, React Native, área dos membros e painel mobile |
| `apps/admin-web` | Painel React/Vite responsivo |
| `functions/src` | API Express, autenticação, conteúdo, moderação e presença |
| `packages/shared/src` | Validações, categorias e design tokens |
| `firebase/tests` | Testes de isolamento para emulador |
| `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `firebase.json` | Regras integrais, TTL, emuladores, Functions e Hosting |
| `.opencode/agents` | Agentes especializados |
| `docs` | Configuração, publicação, segurança e privacidade |

## Primeira execução no Windows — legado Firebase

Instale Node.js **22** (use a revisão LTS mais recente dessa série), npm e JDK **21**. No PowerShell:

```powershell
npm.cmd ci
Copy-Item functions/.env.example functions/.env
Copy-Item apps/admin-web/.env.example apps/admin-web/.env
Copy-Item apps/mobile/.env.example apps/mobile/.env
```

Para teste local isolado, configure `APP_CHECK_EMULATOR_BYPASS=true` no `.env` de Functions e a URL emulada nos clientes. No web, use a configuração do `demo-hope-app`, habilite o Auth Emulator em `http://127.0.0.1:9099` conforme `.env.example`. Se a porta de desenvolvimento do painel mudar, configure a origem exata em `ADMIN_WEB_URL`.

Crie `functions/.secret.local` para o emulador com valores aleatórios descartáveis para `RATE_LIMIT_SECRET`, `META_APP_SECRET` e `META_WEBHOOK_VERIFY_TOKEN`, no formato `NOME=valor`. Não inclua segredos de produção nesse arquivo.

```powershell
npm.cmd run emulators
# em outro terminal:
npm.cmd run dev --workspace @hope/admin-web
# para mobile, depois de configurar o binário de desenvolvimento:
npm.cmd run start --workspace @hope/mobile
```

A API local responde em `http://127.0.0.1:5001/demo-hope-app/southamerica-east1/hopeApi/api/v1/health`; acrescente `docs` no lugar de `health` para o Swagger. Para Android Emulator use `10.0.2.2` em vez de `127.0.0.1`; em aparelho físico, use o IP de rede do computador, somente em rede de desenvolvimento confiável. Os módulos nativos do Firebase exigem development build, não Expo Go.

Para conferir a navegação mobile no navegador, use `npm.cmd run web --workspace @hope/mobile` com a API emulada. Essa visualização não testa atestação, notificações ou credenciais nativas e não substitui o app de produção.

### Contas administrativas

No projeto real, configure credenciais ADC com IAM autorizado (por exemplo, `gcloud auth application-default login`). Para emulador, defina também os dois hosts abaixo. Em ambos, informe os quatro e-mails **por variáveis de ambiente**, sem subir um arquivo de credenciais. Use exclusivamente endereços de teste sob seu controle no emulador.

```powershell
# Somente para demo:
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
$env:HOPE_ADMIN_THIAGO_EMAIL = Read-Host 'E-mail de Thiago'
$env:HOPE_ADMIN_RODRIGO_EMAIL = Read-Host 'E-mail de Rodrigo'
$env:HOPE_ADMIN_ALICE_EMAIL = Read-Host 'E-mail de Alice'
$env:HOPE_ADMIN_MARINA_EMAIL = Read-Host 'E-mail de Marina'
npm.cmd run admin -- provisionar demo-hope-app
```

O script cria contas desativadas com senha aleatória não exibida, configura registro e claims e só então habilita acesso. A primeira senha é definida pelo fluxo oficial **Esqueci minha senha**. No emulador, o link é disponibilizado no ambiente local; não é enviado um e-mail real. Contas pré-criadas só são adotadas com `$env:HOPE_ADOPT_EXISTING='SIM'` após verificar os endereços autorizados e serão submetidas a redefinição de senha e revogação. Não aponte emuladores para projetos de produção.

```powershell
npm.cmd run admin -- desativar ID_DO_PROJETO UID
npm.cmd run admin -- ativar ID_DO_PROJETO UID
npm.cmd run admin -- revogar ID_DO_PROJETO UID
```

## Testes e builds

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:rules
npm.cmd run test:api
npm.cmd run api:build
npm.cmd run build --workspace @hope/admin-web
```

Se a versão Java estiver incorreta, ajuste `JAVA_HOME` para o JDK 21 e coloque `$env:JAVA_HOME\bin` primeiro no `PATH` do terminal. Se uma porta estiver ocupada, encerre apenas o processo que você iniciou ou altere o `firebase.json` e todas as URLs correspondentes. Erro de App Check em produção exige revisar provedor, atestação e allowlist; **não** habilite bypass. FCM e Meta reais não são cobertos pelo emulador do Firebase.

## Publicação

Siga [checklist](docs/CHECKLIST_CONFIGURACAO.md), [Firebase](docs/CONFIGURACAO_FIREBASE.md), [implementação Meta](docs/CONFIGURACAO_WHATSAPP.md), [deploy](docs/DEPLOY.md) e [Android/iOS](docs/PUBLICACAO_ANDROID_IOS.md). Leia a [política de privacidade](docs/PRIVACIDADE.md) e preencha o canal de contato antes de publicar. A liturgia fica indisponível enquanto não houver conteúdo importado de fonte autorizada; nenhuma fonte externa não licenciada é consumida.
