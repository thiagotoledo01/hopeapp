# Evangelho e liturgia no app

O app público não exige que a equipe cadastre leituras. Em **Início** e **Oração**, o cartão **Palavra do dia** oferece um único acesso à **Liturgia Diária**, com o Evangelho dentro do leitor do Hope. O antigo endereço do Evangelho abre a Liturgia Diária no próprio app.

1. A Hope API consulta a data no calendário brasileiro da [Liturgia Diária v3](https://github.com/Dancrf/liturgia-diaria/tree/main/docs/v3). Usa os dados da celebração e as **referências** bíblicas, não o texto das leituras, refrões, orações ou comentários.
2. A API busca os versículos correspondentes da [Bíblia Portuguesa Mundial — eBible.org](https://ebible.org/details.php?id=porbrbsl), tradução brasileira em domínio público, ainda em revisão. O app identifica a edição junto às leituras. Ela **não é a tradução oficial do lecionário da CNBB**.

Quando a referência traz uma letra (`a`, `b` etc.), a edição bíblica pode fornecer o versículo inteiro. Se a fonte informa só o número do salmo, o app exibe o salmo bíblico completo, sem o refrão litúrgico. Se a referência não puder ser resolvida, o app informa que o texto não está disponível, sem trocar por outra leitura.

`GET /api/v1/leituras-diarias?data=AAAA-MM-DD` é o endpoint usado pelo leitor. A API guarda as respostas em memória por tempo limitado. As rotas antigas `/liturgia` e `/evangelho` continuam disponíveis para registros editoriais, mas não abastecem mais o leitor mobile. Não há chave de terceiros nem alteração no Supabase.
