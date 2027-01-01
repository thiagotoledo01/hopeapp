# Confirmação de presença

Monte `presenceRouter(db, guards)` sob `/api/v1`. `publicGuard` (App Check e limite de requisições do pai) protege o início e a consulta pública. A revisão e o registro manual exigem conta administrativa autenticada com a permissão `presencas`, inclusive para a equipe em rodízio. O webhook da Meta não passa por App Check; usa token de verificação no GET e assinatura no POST. Se necessário, aplique um limite de infraestrutura independente de App Check no webhook, respeitando entregas em lote e retentativas da Meta.

## Modos e contrato

`WHATSAPP_MODE` aceita `manual` (padrão), `oficial` ou `simulado`. O modo simulado só funciona com Functions Emulator em projeto `demo-*` ou em testes locais sem marcadores do runtime publicado. Em hipótese alguma o modo simulado abre um chat, chama a Meta ou aceita comandos para sessões oficiais.

`integracoes_whatsapp/{administradorId}` é provisionada pelo servidor. No modo manual configure `numero` (WhatsApp administrativo internacional em dígitos, sem `+`). No oficial, `numero` deve ser o número empresarial Cloud API e também são obrigatórios `wabaId` (ID da conta empresarial no `entry[].id`) e `phoneNumberId` (ID do número em `metadata.phone_number_id`). `ativo: false` desliga a integração; `modo` é opcional e, quando informado, deve corresponder ao modo global ou ser `manual` para encaminhar ao atendimento humano. Na simulação não se exige documento de integração.

| Rota (POST, salvo indicação) | Corpo e resultado |
| --- | --- |
| `/presencas/iniciar` | `{codigo}` → `201 {data:{referencia,url,expiraEm}}`. No oficial e no manual, `url` aponta para `wa.me` com título do evento, `Meu nome:`, `Código do evento:` e `Referência de confirmação:`. O visitante precisa preencher o nome e enviar. No manual sem número integrado, retorna `409 confirmacao_manual`, sem criar sessão. |
| `/presencas/status` | `{referencia}` → `{data:{codigo,status}}`. O status é `pendente`, `confirmado`, `lotado`, `prazo_encerrado`, `indisponivel` ou `expirado`; consultar um status terminal consome o resultado na mesma transação. Referência desconhecida, já consumida ou removida por TTL retorna `404`. |
| `/presencas/revisar` | `{codigo,referencia}` → `{data:{codigo,titulo,inicioEm,expiraEm}}`. Consulta autenticada da sessão manual pendente, sem alterar o contador nem consumir a referência. |
| `/presencas/manual` | `{codigo,referencia}` → `{data:{codigo,quantidadeConfirmados}}`. Valida referência emitida em modo manual e incrementa uma única vez sob as mesmas regras de prazo/lotação. Se a referência expirar, a organização pode usar o ajuste auditado. |
| `/presencas/ajuste` | `{codigo,quantidadeConfirmados,motivo,idempotencia?}` → `{data:{codigo,quantidadeConfirmados}}`. Ajuste absoluto e auditado, inclusive depois do prazo, sem exceder a lotação. Use `correcao_contagem`, `duplicidade`, `registro_indevido` ou `outro`. |
| `GET /webhooks/whatsapp` | Handshake de verificação; challenge em `text/plain` com 200. |
| `/webhooks/whatsapp` | Notificação Meta assinada, `200 {data:{}}` para entregas válidas, incluindo mensagens ignoradas. Apenas no simulador, o `url` retornado pelo início é o caminho do webhook, no qual o cliente de teste dá POST `{simulado:true,referencia}` sem assinatura, em vez de abrir um link. |

No ajuste, envie uma chave aleatória estável (`idempotencia`, 16–128 caracteres alfanuméricos ou `_-`) se houver retentativa automática. Reusar a chave com corpo diferente é recusado. O motivo do ajuste é categórico para evitar gravação acidental de dados pessoais.

## Dados e horário

O documento `eventos/{codigo}` deve conter `inicioEm` em ISO 8601 com fuso explícito (normalizado em UTC pelo backend), `prazoConfirmacao` opcional no mesmo formato, `administradorId`, `status`, `confirmacaoHabilitada`, `quantidadeConfirmados` e opcionalmente `limiteParticipantes`. Confirmações normais só valem para evento publicado, habilitado, antes do prazo e do início, com vagas. A contagem fica no documento administrativo. A API filtra contagem e limite também nas projeções antigas. No Firebase, publique as regras atualizadas e salve novamente os eventos antigos pelo painel para recriar as projeções sem esses campos. Até lá as regras bloqueiam a leitura direta dessas projeções antigas; o app consulta a API.

`sessoes_confirmacao_temporarias` usa hash da referência aleatória de 192 bits como ID. Armazena apenas código, UID do responsável, modo, IDs de roteamento Meta no modo oficial, status e `expiraEm` (Timestamp, até 24 horas no manual ou 15 minutos nos outros modos, limitado ao prazo e início do evento). A referência é de uso único; uma decisão de lotação/prazo também é terminal. `webhooks_processados_temporarios` guarda apenas `expiraEm` sob ID derivado do WABA, destinatário e ID da mensagem, por oito dias. Configure TTL no campo `expiraEm` das duas coleções e negue acesso direto dos clientes. A verificação de prazo é na aplicação e independe do atraso do TTL do Firestore.

No oficial, o nome é validado somente em memória (não vazio e contém pelo menos uma letra) e o código recebido precisa coincidir com a sessão. Mensagens, nomes, contatos, telefones e identificadores do remetente nunca são gravados nem registrados pelo módulo. Não depende de `from` ou `contacts`: referências também funcionam quando a Meta só retorna BSUID. A referência identifica uma tentativa, não um participante: emitir outra referência inicia nova tentativa. `auditoria` é privada; entradas de presença usam `recurso: "presencas"`, `acao: "manual" | "ajuste"`, UID responsável, código em `id`, motivo categórico quando aplicável, valores anterior/posterior e data, sem texto livre.

## Requisitos oficiais da Meta

- Callback público `/api/v1/webhooks/whatsapp` em HTTPS com certificado válido. Vincule a WABA e o número Cloud API ao app e assine o campo `messages` do objeto `whatsapp_business_account`. A permissão para mensagens/webhooks é `whatsapp_business_messaging`; permissões de gestão só para operações de gestão aplicáveis. Use o modo Live em produção e faça App Review/acesso avançado quando aplicável a integrações de parceiros.
- Defina no servidor `META_WEBHOOK_VERIFY_TOKEN` igual ao token configurado no painel e `META_APP_SECRET` igual ao App Secret. Não confunda nenhum deles com token de acesso da Graph API. Este backend não chama a Graph API nem envia mensagens; não precisa de token de acesso em runtime.
- O `GET` valida `hub.mode=subscribe` e `hub.verify_token`, retornando `hub.challenge` sem JSON. O `POST` verifica HMAC-SHA256 sobre os bytes originais em `X-Hub-Signature-256` antes de interpretar JSON. O servidor pai deve preservar `req.rawBody` ou não passar o POST do webhook por `express.json()`; jamais reserialize `req.body` para verificá-lo. Não registre corpo, headers, queries do handshake ou referências, inclusive no proxy.
- A Meta documenta payloads de até 3 MB, lotes com até 1000 atualizações e retentativas por até sete dias. O módulo deduplica as notificações na mesma transação que consome a sessão; se um lote for reentregue, transações já confirmadas não contam novamente.

Fontes: [criação do endpoint](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint), [visão geral e permissões](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview), [payload `messages`](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages).
