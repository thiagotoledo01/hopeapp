# Piloto sem lojas — Hope na bio

Use o PWA nos dois sistemas. O link da bio aponta para a página inicial do Hope, não para o painel administrativo. Um link público pode ser encaminhado; `noindex` não restringe acesso. Os membros continuam sem conta. O Hopiou manual não depende da verificação da Meta.

## 1. Publique o PWA no Render

Crie **New → Static Site** com o repositório privado e a branch `main`. Deixe **Root Directory** em branco.

| Campo | Valor |
|---|---|
| Build Command | `npm ci && npm exec --workspace @hope/mobile -- expo export --platform web` |
| Publish Directory | `apps/mobile/dist` |
| `NODE_VERSION` | A mesma versão Node 22 do painel |
| `EXPO_PUBLIC_BACKEND_PROVIDER` | `supabase` |
| `EXPO_PUBLIC_API_URL` | `https://hope-api-r67i.onrender.com/api/v1` |
| `EXPO_PUBLIC_AUTH_RESET_URL` | `https://hope-painel.onrender.com/recuperar` |
| `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Mesma chave **pública** do painel (`sb_publishable_`). Nunca use a chave secreta. |
| `EXPO_PUBLIC_PRIVACY_CONTACT` | Canal oficial público autorizado pela coordenação |

No novo site, adicione o rewrite **`/*` → `/index.html`**, ação **Rewrite**. Se disponível, use `Cache-Control: no-cache` para `/hope-sw.js` para facilitar atualizações. Confira que `/manifest.webmanifest` retorna o manifesto, `/hope-sw.js` retorna JavaScript e `/conteudo/notificacoes` abre o Hope. No serviço **hope-api**, acrescente o domínio HTTPS exato do PWA à variável `ADMIN_WEB_URL` (sem barra final, separado por vírgula). Não altere a URL de recuperação: ela continua apontando para o painel.

## 2. Habilite Web Push no Render e no Supabase

1. No **SQL Editor** do Supabase, rode a nova migração [202612010001_web_push.sql](../supabase/migrations/202612010001_web_push.sql) uma vez. Não rode novamente a migração inicial. A nova migração apenas admite as coleções privadas de push e cria um índice.
2. No PowerShell da raiz, gere o par VAPID com `npm.cmd exec --workspace @hope/functions -- web-push generate-vapid-keys --json`. Use os valores apenas nos campos abaixo, nunca em commit ou print. O par precisa ser estável entre deploys.
3. Na **Hope API** do Render, salve `HOPE_VAPID_PUBLIC_KEY` e `HOPE_VAPID_PRIVATE_KEY`. Em `HOPE_VAPID_SUBJECT`, use `mailto:` seguido de um e-mail de contato autorizado. Gere outro valor, exclusivo do agendador, com `node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard`. Cole em `HOPE_PUSH_CRON_TOKEN`.
4. No Supabase, habilite **pg_net** em **Database → Extensions**, confirme que **Cron** já está ativo e crie um segredo chamado `hope_push_cron_token` no **Vault**, com o mesmo valor do token do Render. O arquivo [web-push-cron.sql](../supabase/web-push-cron.sql) não contém segredos. Rode-o no **SQL Editor** depois que a API atualizada estiver Live.
5. Confira em **Integrations → Cron → Jobs** se `hope-web-push` está ativo e o agendamento antigo `hope-expiration-hourly` continua ativo. O novo job verifica a fila uma vez por minuto, mas só chama a API se houver um envio vencendo. Chamadas sem credencial são recusadas. Monitore tráfego e disponibilidade no plano gratuito; a entrega não tem SLA.

## 3. Valide com celulares antes de divulgar

- Na tela inicial do site, abrir **Como instalar o Hope** e seguir o passo a passo. **iPhone com iOS 16.4 ou posterior:** Safari → **Compartilhar → Adicionar à Tela de Início**. **Android:** Chrome → **Instalar app** / **Adicionar à tela inicial**. Se o link da bio abrir dentro do Instagram, abra no navegador do celular.
- Abrir pelo ícone instalado. No cartão **Primeiros passos**, tocar em **Ativar notificações** e aceitar o pedido do celular. Se escolher **Agora não**, é possível ativar depois em **Configurações → Avisos por push**. Fechar a janela. No painel, criar um recado de teste em **Avisos → Novo aviso** e deixar **Publicado** para que vá ao ar na hora. Depois de aguardar o job, conferir se tocar no push abre o aviso. Rascunhos não notificam e correções de avisos já publicados não reenviam push. A ação **Notificações** continua disponível para um disparo separado, se necessário. A confirmação do painel é de **enfileiramento**, não de entrega.
- Na Agenda, conferir o dia com um aviso e um evento de categorias diferentes. As cores devem se misturar sem apagar o número; ao tocar no dia, os avisos e eventos devem aparecer abaixo do calendário. Avisos entram na data de publicação e eventos, na data do encontro.
- Testar um lembrete de evento em horário próximo: o Hope agenda o alerta para uma hora antes. Para Indulgências, conferir que a data mostrada é sete dias antes da ocasião, às 9h locais. Cancelar um lembrete e confirmar que não é entregue. Desativar **Avisos por push** também cancela os lembretes web do aparelho.
- Testar avisos, Agenda, Liturgia e Hopiou manual sem login de membro. Arquivar eventos de teste antes da divulgação. Evitar mídia pesada e verificar **Render → Billing** durante o piloto. Não usar produção para testes de carga: validar concorrência em ambiente isolado.

Não é necessário Apple Developer Program, Play Console ou conta de membro. O PWA não foi projetado para uso totalmente offline. A entrega de Web Push exige permissão, conectividade e pode sofrer atraso do provedor ou do aparelho.

## 4. Publique as próximas versões

1. Para cada atualização publicada do app dos membros, aumente a versão em `apps/mobile/package.json` e atualize a entrada `apps/mobile` no `package-lock.json`. O Expo e as Configurações usam a mesma versão.
2. Adicione a versão no início de `apps/mobile/src/releases.ts`, com um resumo curto em português do que mudou para os membros. Mantenha as notas anteriores. O teste do app verifica se a versão e as notas coincidem.
3. O aviso de novidades aparece no Início até a pessoa dispensá-lo naquele aparelho e não dispara push. O histórico fica sempre em **Configurações → Novidades do app**.
