# Diagrama Entidade-Relacionamento — banco do Shiori

Banco **PostgreSQL** no **Supabase** (projeto `ahtalxodwxzmjltbxmaz`), o mesmo usado pelo site e pelo app.
Gerado a partir dos arquivos `supabase/*.sql` do repositório (histórico do banco).

- **43 tabelas** no esquema `public` + a tabela de usuários do Supabase Auth (`auth.users`).
- Todas as tabelas têm **RLS** (Row Level Security): cada pessoa só lê e grava o que as políticas permitem.
- A maioria das tabelas se liga ao usuário por `user_id → auth.users.id` (apagar a conta apaga os dados em cascata).

**Legenda:** `PK` = chave primária, `FK` = chave estrangeira. `||--o{` = um para muitos, `||--o|` = um para um (opcional).

> O app de celular usa diretamente `auth.users` (login), `profiles` (perfil e perfil público) e `user_data` (a lista).
> As demais tabelas são usadas pelas telas que o app abre na parte web (chat, watch party, jogos, liga, moderação…).

## Visão geral

Como as áreas se ligam. Para caber na tela, aqui o usuário aparece ligado só às tabelas centrais de cada área;
todas as ligações "dono do registro" (`user_id`, `actor`, `host`…) estão nos diagramas detalhados de cada área, abaixo.

```mermaid
erDiagram
    users ||--o{ chat_messages : "user_id"
    users ||--o{ follows : "followee"
    users ||--o{ follows : "follower"
    users ||--o{ game_scores : "user_id"
    users ||--o{ leagues : "owner"
    users ||--o{ party_rooms : "host"
    users ||--o{ payments : "user_id"
    users ||--o{ posts : "user_id"
    users ||--o| profiles : "user_id"
    users ||--o| user_data : "user_id"
    users ||--o| user_perks : "user_id"
    chat_messages ||--o{ chat_messages : "reply_to"
    chat_rooms ||--o{ chat_messages : "room_id"
    league_members ||--o{ league_picks : "league_id, user_id"
    leagues ||--o{ league_members : "league_id"
    party_items ||--o{ party_votes : "code, media_id"
    party_quiz ||--o{ party_quiz_answers : "code"
    party_rooms ||--o{ party_items : "code"
    party_rooms ||--o{ party_members : "code"
    party_rooms ||--o{ party_messages : "code"
    party_rooms ||--o| party_playback : "code"
    party_rooms ||--o| party_quiz : "code"
    posts ||--o{ post_comments : "post_id"
    posts ||--o{ post_likes : "post_id"
    season_catalog ||--o{ league_picks : "media_id"
```

## Conta, perfil e lista

O núcleo usado pelo app: login (Supabase Auth), perfil público, a lista de animes/mangás (um documento JSON por usuário) e benefícios.

```mermaid
erDiagram
    profiles {
        uuid user_id PK,FK
        text username
        text display_name
        boolean is_public
        jsonb snapshot
        timestamptz updated_at
        text avatar_url
        text banner_url
        text bio
        int favorite_id
        timestamptz created_at
        boolean share_activity
    }
    user_data {
        uuid user_id PK,FK
        jsonb doc
        text device
        timestamptz updated_at
    }
    user_perks {
        uuid user_id PK,FK
        boolean owner
        timestamptz supporter_since
        integer donated_cents
        timestamptz plus_until
        text banner
        timestamptz updated_at
    }
    birthdates {
        uuid user_id PK,FK
        date birthdate
        timestamptz set_at
    }
    admins {
        uuid user_id PK,FK
    }
    payments {
        uuid id PK
        uuid user_id FK
        text kind
        integer months
        integer amount_cents
        text status
        bigint mp_payment_id
        text qr_code
        text qr_base64
        timestamptz expires_at
        timestamptz created_at
        timestamptz approved_at
        timestamptz refunded_at
    }
    users {
        uuid id PK
        text email
    }
    users ||--o| admins : "user_id"
    users ||--o| birthdates : "user_id"
    users ||--o{ payments : "user_id"
    users ||--o| profiles : "user_id"
    users ||--o| user_data : "user_id"
    users ||--o| user_perks : "user_id"
```

| Tabela | O que guarda |
|---|---|
| `profiles` | Perfil público: apelido, nome, avatar, privacidade e o resumo (snapshot) mostrado em /u/apelido. |
| `user_data` | A lista do usuário inteira em um documento JSON (entradas, removidos, listas personalizadas, histórico). |
| `user_perks` | Benefícios: dono, apoiador, Shiori Plus, banner. |
| `birthdates` | Data de nascimento (protegida contra edição). |
| `admins` | Quem é moderador. |
| `payments` | Pagamentos e doações (Mercado Pago). |

## Social

Seguir, bloquear, atividades, notificações, denúncias e as postagens/reviews com comentários e curtidas.

```mermaid
erDiagram
    follows {
        uuid follower PK,FK
        uuid followee PK,FK
        text status
        timestamptz created_at
    }
    blocks {
        uuid blocker PK,FK
        uuid blocked PK,FK
        timestamptz created_at
    }
    activities {
        bigint id PK
        uuid user_id FK
        text kind
        int media_id
        jsonb media
        int value
        text status
        timestamptz created_at
    }
    notifications {
        bigint id PK
        uuid user_id FK
        uuid actor FK
        text kind
        boolean read
        timestamptz created_at
    }
    reports {
        bigint id PK
        uuid reporter FK
        uuid target_user FK
        text target_kind
        text target_id
        text reason
        text details
        text status
        timestamptz created_at
        timestamptz resolved_at
    }
    posts {
        bigint id PK
        uuid user_id FK
        text kind
        int media_id
        jsonb media
        text body
        int score
        boolean spoiler
        int episode
        int like_count
        int comment_count
        boolean hidden
        timestamptz created_at
        timestamptz updated_at
    }
    post_comments {
        bigint id PK
        bigint post_id FK
        uuid user_id FK
        text body
        boolean hidden
        timestamptz created_at
    }
    post_likes {
        bigint post_id PK,FK
        uuid user_id PK,FK
        timestamptz created_at
    }
    users {
        uuid id PK
        text email
    }
    users ||--o{ activities : "user_id"
    users ||--o{ blocks : "blocked"
    users ||--o{ blocks : "blocker"
    users ||--o{ follows : "followee"
    users ||--o{ follows : "follower"
    users ||--o{ notifications : "actor"
    users ||--o{ notifications : "user_id"
    users ||--o{ post_comments : "user_id"
    users ||--o{ post_likes : "user_id"
    users ||--o{ posts : "user_id"
    users ||--o{ reports : "reporter"
    users ||--o{ reports : "target_user"
    posts ||--o{ post_comments : "post_id"
    posts ||--o{ post_likes : "post_id"
```

| Tabela | O que guarda |
|---|---|
| `follows` | Quem segue quem. |
| `blocks` | Bloqueios entre usuários. |
| `activities` | Feed de atividades (adicionou, completou, deu nota…). |
| `notifications` | Notificações (curtidas, comentários, seguidores…). |
| `reports` | Denúncias de usuários/conteúdo. |
| `posts` | Postagens e reviews. |
| `post_comments` | Comentários de postagens. |
| `post_likes` | Curtidas de postagens. |

## Chat

Salas de conversa da comunidade.

```mermaid
erDiagram
    chat_rooms {
        text id PK
        text title
        jsonb media
        int message_count
        timestamptz last_message_at
        timestamptz created_at
    }
    chat_messages {
        bigint id PK
        text room_id FK
        uuid user_id FK
        text body
        boolean spoiler
        int episode
        bigint reply_to FK
        boolean hidden
        timestamptz created_at
    }
    chat_mutes {
        uuid user_id PK,FK
        timestamptz until
        text reason
        timestamptz created_at
    }
    users {
        uuid id PK
        text email
    }
    users ||--o{ chat_messages : "user_id"
    users ||--o| chat_mutes : "user_id"
    chat_messages ||--o{ chat_messages : "reply_to"
    chat_rooms ||--o{ chat_messages : "room_id"
```

| Tabela | O que guarda |
|---|---|
| `chat_rooms` | Salas de chat. |
| `chat_messages` | Mensagens do chat (com resposta a outra mensagem). |
| `chat_mutes` | Usuários silenciados no chat. |

## Watch party

Salas para assistir junto: membros, fila de títulos com votos, player sincronizado, chat ao vivo e quiz.

```mermaid
erDiagram
    party_rooms {
        text code PK
        uuid host FK
        text name
        text status
        jsonb winner
        timestamptz created_at
    }
    party_members {
        text code PK,FK
        uuid user_id PK,FK
        text name
        timestamptz joined_at
    }
    party_items {
        text code PK,FK
        int media_id PK
        jsonb media
        uuid added_by FK
        text added_name
        timestamptz created_at
    }
    party_votes {
        text code PK,FK
        int media_id PK,FK
        uuid user_id PK,FK
    }
    party_playback {
        text code PK,FK
        text episode_url
        text episode_id
        text title
        boolean playing
        double position
        timestamptz updated_at
        uuid updated_by FK
        text by_name
        text by_client
    }
    party_messages {
        bigint id PK
        text code FK
        uuid user_id FK
        text name
        text body
        text kind
        timestamptz created_at
    }
    party_quiz {
        text code PK,FK
        text status
        int round
        int total
        int seconds
        jsonb question
        int answer
        jsonb history
        timestamptz started_at
        timestamptz updated_at
    }
    party_quiz_answers {
        text code PK,FK
        int round PK
        uuid user_id PK,FK
        text name
        int choice
        timestamptz answered_at
    }
    users {
        uuid id PK
        text email
    }
    users ||--o{ party_items : "added_by"
    users ||--o{ party_members : "user_id"
    users ||--o{ party_messages : "user_id"
    users ||--o{ party_playback : "updated_by"
    users ||--o{ party_quiz_answers : "user_id"
    users ||--o{ party_rooms : "host"
    users ||--o{ party_votes : "user_id"
    party_items ||--o{ party_votes : "code, media_id"
    party_quiz ||--o{ party_quiz_answers : "code"
    party_rooms ||--o{ party_items : "code"
    party_rooms ||--o{ party_members : "code"
    party_rooms ||--o{ party_messages : "code"
    party_rooms ||--o| party_playback : "code"
    party_rooms ||--o| party_quiz : "code"
```

| Tabela | O que guarda |
|---|---|
| `party_rooms` | Salas de watch party (código de 6 letras). |
| `party_members` | Membros de cada sala. |
| `party_items` | Fila de títulos sugeridos na sala. |
| `party_votes` | Votos nos títulos da fila. |
| `party_playback` | Estado do player sincronizado (episódio, posição, play/pause). |
| `party_messages` | Chat ao vivo da sala. |
| `party_quiz` | Quiz da sala. |
| `party_quiz_answers` | Respostas do quiz. |

## Jogos e Liga

Jogos diários validados no servidor (anti-trapaça) e a liga de temporada (fantasy de animes).

```mermaid
erDiagram
    game_pool {
        int id PK
        text r
        text e
        text n
        text c
        text_array g
        int y
        text s
        text f
        int ep
        int sc
        int p
        boolean main
    }
    game_runs {
        uuid id PK
        uuid user_id FK
        text game
        date day
        jsonb state
        int score
        timestamptz created_at
        timestamptz finished_at
    }
    game_scores {
        uuid user_id PK,FK
        text game PK
        date day PK
        int score
        jsonb detail
        text name
        int plays
        timestamptz updated_at
    }
    game_cover_tokens {
        uuid token PK
        text cover
        timestamptz expires_at
    }
    leagues {
        uuid id PK
        text code
        text name
        text season
        int year
        uuid owner FK
        timestamptz created_at
    }
    league_members {
        uuid league_id PK,FK
        uuid user_id PK,FK
        text name
        int swaps_left
        timestamptz joined_at
    }
    league_picks {
        bigint id PK
        uuid league_id FK
        uuid user_id FK
        int media_id FK
        timestamptz picked_at
        int base_pop
        timestamptz dropped_at
        int end_pop
        int end_score
    }
    season_catalog {
        int media_id PK
        text season
        int year
        jsonb title
        text cover
        text color
        text format
        int episodes
        int popularity
        int score
        text status
        int next_episode
        timestamptz next_airing_at
        timestamptz updated_at
    }
    users {
        uuid id PK
        text email
    }
    users ||--o{ game_runs : "user_id"
    users ||--o{ game_scores : "user_id"
    users ||--o{ league_members : "user_id"
    users ||--o{ leagues : "owner"
    league_members ||--o{ league_picks : "league_id, user_id"
    leagues ||--o{ league_members : "league_id"
    season_catalog ||--o{ league_picks : "media_id"
```

| Tabela | O que guarda |
|---|---|
| `game_pool` | Banco de perguntas/títulos dos jogos. |
| `game_runs` | Partidas em andamento (validadas no servidor). |
| `game_scores` | Pontuação diária por jogo. |
| `game_cover_tokens` | Fichas temporárias do jogo da capa. |
| `leagues` | Ligas de temporada. |
| `league_members` | Participantes da liga. |
| `league_picks` | Animes escolhidos por cada participante. |
| `season_catalog` | Catálogo da temporada usado pela liga. |

## Moderação e operação

Registro de moderação, filtros de termos, relatos de bugs, erros do app, configurações, segredos e notificações push.

```mermaid
erDiagram
    mod_log {
        bigint id PK
        uuid actor FK
        text action
        uuid target_user
        text target
        jsonb details
        timestamptz created_at
    }
    banned_terms {
        text term PK
        uuid added_by FK
        timestamptz created_at
    }
    bug_reports {
        bigint id PK
        uuid user_id FK
        text kind
        text message
        text page
        text device
        text status
        text reply
        timestamptz created_at
    }
    client_errors {
        bigint id PK
        text sig
        text message
        text stack
        text page
        text device
        text version
        integer count
        integer users
        uuid last_user
        timestamptz first_at
        timestamptz last_at
        boolean resolved
    }
    client_error_rate {
        timestamptz minute PK
        integer n
    }
    app_config {
        text key PK
        text value
    }
    app_secrets {
        text name PK
        text value
        timestamptz created_at
    }
    push_subscriptions {
        bigint id PK
        uuid user_id FK
        text endpoint
        text p256dh
        text auth
        text lang
        timestamptz created_at
    }
    push_log {
        uuid user_id PK,FK
        int media_id PK
        int episode PK
        timestamptz sent_at
    }
    tick_state {
        int id PK
        timestamptz last_run
        timestamptz last_air
        jsonb info
    }
    users {
        uuid id PK
        text email
    }
    users ||--o{ banned_terms : "added_by"
    users ||--o{ bug_reports : "user_id"
    users ||--o{ mod_log : "actor"
    users ||--o{ push_log : "user_id"
    users ||--o{ push_subscriptions : "user_id"
```

| Tabela | O que guarda |
|---|---|
| `mod_log` | Registro de ações de moderação. |
| `banned_terms` | Termos proibidos. |
| `bug_reports` | Relatos de problemas e sugestões. |
| `client_errors` | Erros registrados pelos navegadores/apps. |
| `client_error_rate` | Contagem de erros por minuto. |
| `app_config` | Configurações públicas (ex.: chave do anti-robô). |
| `app_secrets` | Segredos do servidor (sem acesso pelo app). |
| `push_subscriptions` | Inscrições de notificação push. |
| `push_log` | Episódios já avisados por push. |
| `tick_state` | Estado da tarefa agendada de avisos. |

## Imagens (PNG)

Os mesmos diagramas em imagem, para usar em documentos e apresentações:

- [Visão geral](diagramas/er-00-visao-geral.png)
- [Conta, perfil e lista](diagramas/er-01-conta-perfil-e-lista.png)
- [Social](diagramas/er-02-social.png)
- [Chat](diagramas/er-03-chat.png)
- [Watch party](diagramas/er-04-watch-party.png)
- [Jogos e Liga](diagramas/er-05-jogos-e-liga.png)
- [Moderação e operação](diagramas/er-06-moderacao-e-operacao.png)
