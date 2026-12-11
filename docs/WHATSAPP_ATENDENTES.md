# Fila de atendentes do WhatsApp

As confirmações de presença saem do app como um link `wa.me` e são distribuídas,
em rodízio, entre as pessoas atendentes cadastradas no banco. O app e as APIs
públicas **nunca** recebem os números: elas recebem apenas o link pronto.

## Onde cadastrar

No Supabase, abra **Table Editor → schema `hope_private` → tabela `documents`** e
crie (ou edite) o registro:

- `collection`: `configuracoes`
- `id`: `whatsapp_atendentes`
- `body`:

```json
{
  "atendentes": [
    { "nome": "Beatriz", "numero": "" },
    { "nome": "Alice", "numero": "" },
    { "nome": "Marina", "numero": "" }
  ],
  "proximo": 0
}
```

Preencha cada `numero` com o WhatsApp no formato internacional, somente dígitos
(exemplo de formato: `55` + DDD + número, sem `+`, espaços ou traços). Não envie
esses números por chat, issues, prints ou mensagens de commit.

No Firebase, o documento equivalente é
`configuracoes/whatsapp_atendentes` com o mesmo conteúdo.

## Como funciona

- A ordem do array é a ordem do rodízio. Comece por Beatriz, Alice e Marina e
  ajuste depois se a equipe mudar.
- Cada clique em **Confirmar pelo WhatsApp** grava `proximo` e chama a próxima
  pessoa da lista.
- Se o documento não existir, estiver vazio ou tiver números inválidos, o app
  usa o número manual já configurado em `integracoes_whatsapp` como reserva.
- O contador é atualizado dentro de uma transação, então dois membros clicando
  ao mesmo tempo não recebem o mesmo atendente por engano.
- Quem recebe a mensagem pode registrar a presença no painel em
  **Hopiou! (Presenças)**, desde que a conta tenha a permissão `presencas`.
  Não é mais necessário ser o administrador responsável pelo evento.
- Cada atendente precisa de uma conta administrativa ativa. Se Beatriz, Alice ou
  Marina ainda não tiverem conta, um superadministrador deve criá-la em
  **Painel → Administradores** e marcar a permissão `presencas`. O primeiro
  acesso usa o fluxo de recuperação de senha; não compartilhe senhas por chat.

## Conferir sem expor números

No painel do Supabase, confira apenas a quantidade de atendentes e o índice
`proximo`. Evite abrir o `body` em telas compartilhadas ou gravar prints.
