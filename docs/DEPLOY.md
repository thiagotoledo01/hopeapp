# Deploy do Hope

Execute os comandos em PowerShell na raiz do repositório, exceto os de publicação do mobile. Use Node.js 22 e npm; `apps/mobile`, `apps/admin-web` e `functions` são workspaces da mesma instalação. Faça o primeiro deploy em homologação e repita em produção só depois da validação.

## 1. Preparar o ambiente

```powershell
node --version
npm --version
npm ci
npx firebase --version
npx firebase login
npx firebase projects:list
$Projeto = 'ID-REAL-DO-PROJETO'
```

Use `npm ci` em um checkout com `package-lock.json` sincronizado. Se estiver preparando o lockfile pela primeira vez, execute `npm install` na raiz e versione o lockfile antes de automatizar o deploy. Não instale uma árvore npm independente em cada workspace. Se o PowerShell bloquear os wrappers `.ps1`, use `npm.cmd` e `npx.cmd` nos exemplos em vez de reduzir a política de execução da máquina.

Confirme o ID em todos os comandos, as permissões de implantação e a conta de faturamento do projeto. Faça a [configuração do Firebase](CONFIGURACAO_FIREBASE.md) antes de publicar. Para CI, prefira credenciais de curta duração por [Application Default Credentials](https://firebase.google.com/docs/cli#cli-ci-systems). Separe a identidade que publica da conta de serviço da função e conceda somente o acesso necessário.

Configure o painel em `apps/admin-web` com valores **do projeto de destino**, inclusive reCAPTCHA Enterprise. Em Firebase Hosting, use a API no mesmo domínio (`/api/v1`). Configure `APP_CHECK_APP_IDS` no backend e verifique as declarações dos segredos usados, como `RATE_LIMIT_SECRET` para o limite de requisições. No modo oficial, veja também o [guia WhatsApp](CONFIGURACAO_WHATSAPP.md). Valores sensíveis devem ficar no Secret Manager e estar vinculados à função que os usa. Para cadastrar um segredo já declarado, substitua o nome ilustrativo no comando abaixo; ele solicita o valor sem incluí-lo no comando:

```powershell
npx firebase functions:secrets:set NOME_DECLARADO_NO_CODIGO --project $Projeto
```

Defina `RATE_LIMIT_SECRET` com valor criptograficamente aleatório. O mesmo endpoint cobre todos os modos e vincula também `META_APP_SECRET` e `META_WEBHOOK_VERIFY_TOKEN` ao deploy. Em modo exclusivamente manual, preencha ambos com valores aleatórios distintos que não são credenciais Meta; ao mudar para oficial, substitua pelos valores corretos e republique. Ao rotacionar, valide a nova versão antes de retirar a anterior. Não use `functions.config()` para configuração nova nem publique arquivos locais com segredos. No emulador, use `functions/.secret.local` ignorado pelo Git com três valores descartáveis, sem acesso a segredos da nuvem.

## 2. Validar o código e os artefatos

```powershell
npm run typecheck
npm test
npm run test:rules
npm run test:api
npm run api:build
npm run build --workspace apps/admin-web
```

Instale o Java compatível com a versão da Emulator Suite para `test:rules`. Para testes integrados use `npm run emulators` (projeto `demo-hope-app`) e as portas do `firebase.json`. App Check e FCM nativos, APNs e o handshake com a Meta precisam de validação própria em homologação.

O `firebase.json` publica `functions/` como Functions de 2ª geração em Node.js 22; `npm run api:build` gera o ponto de entrada empacotado `functions/lib/index.cjs` e também é chamado no *predeploy*. A instalação de dependências na nuvem usa a origem enviada; não conte com `node_modules` nem com links locais do monorepo. O build do painel deve gerar `apps/admin-web/dist`. Confirme que os valores Web foram incorporados para o ambiente certo antes de publicar.

Custos possíveis: plano Blaze, operações/TTL do Firestore, execução e rede de Functions, Hosting além da cota, Secret Manager, Cloud Logging e serviços de atestação. Não dependa da cota gratuita para produção. Configure alertas do Google Cloud Billing; eles não são um teto de gastos. Custos de Meta, parceiro, Apple, Google Play e EAS dependem da conta e do plano.

## 3. Publicar, em ordem

```powershell
npx firebase deploy --only "firestore:rules,firestore:indexes" --project $Projeto
npx firebase deploy --only functions --project $Projeto
npx firebase deploy --only hosting --project $Projeto
```

As regras e os índices vêm dos arquivos na raiz, vinculados no `firebase.json`. Aguarde os índices/políticas TTL ficarem ativos antes de depender deles. Se existir um bucket Firebase usado no projeto, publique também `npx firebase deploy --only storage --project $Projeto` para aplicar `storage.rules`. O Hope não precisa de bucket para uploads; não use o `npm run deploy` genérico se quiser omitir esse alvo.

O Hosting encaminha `/api/**` a `hopeApi` em `southamerica-east1` antes do fallback do painel para `index.html`. Verifique o domínio HTTPS final e se uma rota válida da API devolve JSON, não o HTML da SPA. O webhook a informar à Meta termina em `/api/v1/webhooks/whatsapp`; siga o [guia WhatsApp](CONFIGURACAO_WHATSAPP.md).

## 4. Validar e recuperar

- Teste login e autorização via script `npm run admin -- <...>` conforme o [README](../README.md) para provisionar administradores; valide que contas não provisionadas não ganham permissão. Teste o painel real com App Check.
- Confira no Firestore as políticas TTL, nos dispositivos os avisos públicos pelo FCM e no modo oficial o webhook, a deduplicação de reenvios e a ausência de dados pessoais nos logs.
- Em caso de regressão, volte o Hosting para uma versão conhecida no console. Para Functions e regras, republique o código/arquivos da versão anterior a partir de um checkout limpo; voltar o Hosting sozinho não reverte API, banco, TTL, segredos nem migrações. Preserve compatibilidade com versões mobile já instaladas.

## Liturgia: fallback editorial

Não configure uma API externa de liturgia presumida. Use a importação editorial do projeto como fallback: obtenha autorização para republicação digital, registre fonte, versão e condições de atribuição, revise datas e textos e só então importe no formato aceito pelo painel, conforme a implementação. Valide em homologação a publicação e a consulta da data (`AAAA-MM-DD`) em `/api/v1/liturgia` e `/api/v1/evangelho`. Sem material autorizado ou para uma data faltante, mantenha a liturgia indisponível em vez de copiar textos de sites ou apresentar conteúdo inventado como oficial.

**Referências oficiais:** [Firebase CLI](https://firebase.google.com/docs/cli), [runtime das Functions](https://firebase.google.com/docs/functions/manage-functions#set_nodejs_version), [dependências das Functions](https://firebase.google.com/docs/functions/handle-dependencies), [parâmetros e segredos](https://firebase.google.com/docs/functions/config-env), [regras](https://firebase.google.com/docs/rules/manage-deploy), [Hosting e rewrites](https://firebase.google.com/docs/hosting/full-config), [rollback do Hosting](https://firebase.google.com/docs/hosting/manage-hosting-resources#roll-back), [npm workspaces](https://docs.npmjs.com/cli/v11/using-npm/workspaces/), [Santa Sé: publicação e direitos dos textos litúrgicos, §§ 37–40](https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20211022_decreto-can838-cdc_en.html).
