# Hope API

Prefixo `/api/v1`, respostas `{data: ...}` e erros `{error:{code,message,campos?}}`. Veja `/api/v1/openapi.json` e `/api/v1/docs`. Configuração pública do Firebase não concede acesso à API.

- Públicas: listas e detalhes em `/avisos`, `/eventos`, `/hope-fit`, `/perguntas`, `/respostas`, `/oracoes`, `/intencoes`, `/novenas`, `/pocket`, `/galeria`, `/notificacoes`; categorias em `/categorias`; liturgia e evangelho em `/liturgia?data=AAAA-MM-DD` e `/evangelho?data=AAAA-MM-DD`.

  Se não houver liturgia ou evangelho publicado para a data solicitada, a API responde `200` com `{ "data": null }`: isso é ausência de conteúdo, não indisponibilidade da API.
- Leitor automático do app: `/leituras-diarias?data=AAAA-MM-DD`, com referências do calendário brasileiro e textos bíblicos de domínio público. Veja [Fontes litúrgicas](FONTES_LITURGICAS.md).
- Escrita pública controlada: `POST /perguntas`, `/sugestoes`, `/presencas/iniciar`, `/presencas/status`. Identificação dos clientes por App Check, não Firebase Auth. Status Hopiou usa corpo JSON, não query string.
- Privilegiadas: `GET /auth`; `/administradores` (`GET`, `PATCH /:uid`); `/admin/{recurso}` (`GET`, `POST`, `PUT/DELETE /:id` conforme operação); `/presencas/manual`, `/presencas/ajuste`. Exigem `Authorization: Bearer <ID Token>` e `X-Firebase-AppCheck`.
- Meta: `GET /webhooks/whatsapp` para verificação; `POST` com `X-Hub-Signature-256` para eventos. Sem App Check. Não publique segredos ou mensagens em exemplos de chamados.
- Listas retornam `{items,nextCursor}`. Siga o cursor opaco até `null`, inclusive em páginas sem itens filtrados. `limit` aceita até 50. Avisos são ordenados por publicação; eventos aceitam `de` e `ate` (ISO `AAAA-MM-DD`, inclusivos), ordenados por data. `GET /admin/presencas` apresenta eventos com confirmação, limitados ao próprio responsável, ou todos para superadministrador.

Administração de conta e recuperação de senha usam o SDK oficial para evitar roteamento de senha pela Hope API. `GET /health` só verifica o processo; não testa Firebase, Meta, liturgia ou FCM.
