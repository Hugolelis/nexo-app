# Nexo

Plataforma social de jogos. No Nexo você descobre jogos, organiza sua biblioteca, avalia o que jogou, segue outros jogadores e acompanha o que a comunidade está jogando.

O repositório é um monorepo com duas aplicações:

| Pasta | O que é | Tecnologias |
|---|---|---|
| [`backend/`](backend) | API REST | Node.js 22, TypeScript, Fastify 5, PostgreSQL 16, Prisma 7 |
| [`frontend/`](frontend) | App mobile e web | Expo 57, React Native 0.86, Expo Router, TypeScript |

## Sumário

- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Pré-requisitos](#pré-requisitos)
- [Início rápido](#início-rápido)
- [Backend](#backend)
- [Frontend](#frontend)
- [Testes e qualidade](#testes-e-qualidade)
- [CI/CD](#cicd)
- [Deploy](#deploy)
- [Segurança](#segurança)
- [Contribuindo](#contribuindo)
- [Licença](#licença)
- [Documentação adicional](#documentação-adicional)

## Funcionalidades

**Conta e segurança**
- Cadastro e login por username ou e-mail.
- Access token curto (15 min por padrão) e refresh token rotativo, com revogação por sessão.
- Recuperação de senha por e-mail, com token aleatório guardado apenas como hash.
- Senhas com Argon2.

**Jogos**
- Catálogo com busca, filtros, paginação e jogos em alta.
- Dados vindos da IGDB/Twitch e cacheados no PostgreSQL. Se a IGDB cair, a API continua servindo o cache.
- Página de detalhes com nota agregada, reviews e o estado do jogo para o usuário logado.

**Biblioteca pessoal**
- Status por jogo (quero jogar, jogando, zerado, tentei e abandonado), progresso e favoritos.
- Listas personalizadas (coleções) com jogos adicionados e removidos individualmente.

**Reviews**
- Nota e texto publicados imediatamente, com moderação posterior.
- Denúncia de reviews por outros usuários.

**Social**
- Perfil próprio e público, com estatísticas, reviews e listas públicas.
- Seguir e deixar de seguir, listas de seguidores e seguindo.
- Busca de usuários por username.
- Feed de atividade, com descoberta quando o usuário ainda não segue ninguém.
- Notificações tipadas, com contagem de não lidas.
- Upload de avatar e banner (JPEG, PNG ou WebP, até 5 MB).

**Administração**
- Dashboard com métricas, gestão de usuários (bloqueio e desbloqueio), fila de moderação de reviews e tratamento de denúncias.
- Hierarquia de papéis: usuário, admin e master. O master promove, rebaixa e bane.
- Log de auditoria das ações administrativas.

## Arquitetura

```
┌──────────────────────┐        HTTPS / JSON        ┌──────────────────────┐
│  App Expo            │ ─────────────────────────▶ │  API Fastify         │
│  (iOS, Android, Web) │ ◀───────────────────────── │  /api/*  ·  /docs    │
└──────────────────────┘                            └─────────┬────────────┘
                                                              │ Prisma
                                          ┌───────────────────┼──────────────────┐
                                          ▼                   ▼                  ▼
                                   ┌─────────────┐   ┌────────────────┐   ┌─────────────┐
                                   │ PostgreSQL  │   │ IGDB / Twitch  │   │ SMTP        │
                                   │ dados+cache │   │ catálogo       │   │ reset senha │
                                   └─────────────┘   └────────────────┘   └─────────────┘
```

- O backend é organizado por feature em `backend/src/modules`, cada uma com rotas, controller, serviço, contratos e documentação Swagger.
- O contrato da API é publicado em OpenAPI e pode ser explorado no Swagger UI em `/docs`.
- O frontend usa roteamento baseado em arquivos (Expo Router), com um cliente HTTP central em `frontend/services/api.ts`.
- Os uploads ficam em `backend/public` (volume persistente). Para mais de uma réplica da API, troque por um object storage compartilhado.

## Estrutura do repositório

```
Nexo/
├── .github/workflows/nexo_ci.yml   # Pipeline de CI (GitHub Actions)
├── backend/
│   ├── src/
│   │   ├── modules/                # admin, auth, games, health, library, master,
│   │   │                           # me, notification, reviews, search, social, users
│   │   ├── shared/                 # config, erros, middlewares, integrações, utilitários
│   │   ├── scripts/                # sync-games, translate-descriptions
│   │   └── tests/                  # testes de integração (Vitest)
│   ├── prisma/                     # schema, migrations e seeds
│   ├── scripts/                    # deploy, backup, restore e cron
│   ├── postman/                    # collection da API
│   ├── Dockerfile
│   └── docker-compose.yml
└── frontend/
    ├── app/                        # telas (Expo Router)
    │   ├── (auth)/                 # login e cadastro
    │   ├── (tabs)/                 # home, busca de usuários, avaliar jogo, perfil
    │   ├── games/[id].tsx          # detalhe do jogo
    │   ├── list/[id].tsx           # detalhe de uma lista
    │   └── social/[username].tsx   # perfil público
    ├── components/                 # componentes reutilizáveis
    ├── context/                    # AuthContext e ToastContext
    ├── services/                   # clientes da API (auth, games, library, me, ...)
    ├── hooks/ · constants/ · types/
    └── app.json
```

## Pré-requisitos

| Ferramenta | Versão | Para quê |
|---|---|---|
| Node.js | 22.12 ou superior | backend e frontend |
| npm | o que acompanha o Node | gerenciador de pacotes |
| Docker e Docker Compose | recente | subir API e banco (recomendado) |
| PostgreSQL | 16 | só se rodar o backend sem Docker |
| Expo Go, emulador Android ou simulador iOS | — | testar o app em dispositivo (a versão web roda no navegador) |
| Credenciais Twitch/IGDB | — | sincronizar o catálogo de jogos |
| Servidor SMTP | — | enviar o link de recuperação de senha |

## Início rápido

O caminho mais curto para ver tudo funcionando: API e banco no Docker, app no Expo.

### 1. Suba a API com Docker

Crie `backend/.env` (o arquivo não é versionado):

```env
POSTGRES_USER=nexo
POSTGRES_PASSWORD=uma-senha-local-forte
POSTGRES_DB=nexo
DATABASE_URL=postgresql://nexo:uma-senha-local-forte@db:5432/nexo?schema=public
SECRET=um-segredo-com-pelo-menos-32-caracteres

# Opcionais
IGDB_CLIENT_ID=
IGDB_CLIENT_SECRET=
MASTER_EMAIL=
MASTER_PASSWORD=
```

Depois:

```bash
cd backend
docker compose up --build -d
curl http://127.0.0.1:3000/api/verify/ready
```

O Compose sobe o PostgreSQL, aplica migrations e seeds e só então inicia a API em `http://127.0.0.1:3000`. O Swagger fica em `http://127.0.0.1:3000/docs`.

### 2. Rode o app

```bash
cd frontend
npm install
npm start
```

No terminal do Expo, pressione `w` para abrir no navegador, `a` para o emulador Android ou `i` para o simulador iOS, ou leia o QR code com o Expo Go.

Em desenvolvimento o app descobre sozinho o endereço da API: usa o mesmo host pelo qual o Expo está sendo acessado, na porta 3000. Para apontar para outro backend, defina `EXPO_PUBLIC_API_URL` (ver [Frontend](#frontend)).

> A API do Compose escuta só em `127.0.0.1`. Para testar em um celular físico, defina `API_BIND_ADDRESS=0.0.0.0` em `backend/.env`, e só faça isso em rede confiável.

## Backend

Referência completa, com todos os endpoints, backup/restore e operação: [`backend/README.md`](backend/README.md).

### Rodando sem Docker

Requer um PostgreSQL 16 acessível. Em `backend/.env`:

```env
DATABASE_URL=postgresql://usuario:senha@localhost:5432/nexo?schema=public
SECRET=um-segredo-com-pelo-menos-32-caracteres
```

```bash
cd backend
npm install
npm run generate        # gera o Prisma Client
npm run migrate:deploy  # aplica as migrations
npm run sync:seeds      # papéis, versão e usuário master
npm run dev             # API com reload em http://localhost:3000
```

### Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|:---:|---|
| `DATABASE_URL` | sim | Conexão PostgreSQL |
| `SECRET` | sim | Segredo JWT, mínimo de 32 caracteres |
| `PORT`, `HOST` | não | Padrão `3000` e `0.0.0.0` |
| `CORS_ORIGINS` | produção | Origens permitidas, separadas por vírgula |
| `TRUST_PROXY` | não | Proxies ou CIDRs confiáveis |
| `TOKEN_EXPIRES` | não | Validade do access token (padrão `15m`) |
| `REFRESH_TOKEN_EXPIRES` | não | Validade da sessão (padrão `7d`) |
| `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` | catálogo | Aplicação Twitch |
| `IGDB_CACHE_TTL_MINUTES` | não | Validade do cache (padrão `1440`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | reset de senha | Envio do e-mail de recuperação |
| `APP_URL` | reset de senha | URL base usada no link do e-mail |
| `MASTER_EMAIL`, `MASTER_PASSWORD` | não | Cria o primeiro usuário master (senha com 12+ caracteres) |

A API recusa iniciar com `SECRET` de menos de 32 caracteres. Não há segredos padrão versionados.

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | API em modo desenvolvimento, com reload |
| `npm run build` / `npm start` | Compila e executa o JavaScript compilado |
| `npm run generate` | Gera o Prisma Client |
| `npm run migrate -- nome` | Cria e aplica uma migration em desenvolvimento |
| `npm run migrate:deploy` | Aplica as migrations existentes |
| `npm run sync:seeds` | Executa os seeds idempotentes |
| `npm run sync:games` | Sincroniza o catálogo com a IGDB |
| `npm test` | Testes de integração (Vitest) |
| `npm run test:coverage` | Testes com cobertura |
| `npm run format` / `format:check` | Formata ou verifica com Biome |
| `npm run typecheck` | Checagem de tipos |

### Principais rotas

Todas sob o prefixo `/api`. A lista completa está em [`backend/README.md`](backend/README.md#endpoints) e no Swagger.

| Área | Rotas |
|---|---|
| Health | `GET /verify/health`, `GET /verify/ready` |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password` |
| Conta | `GET, PUT, DELETE /me`, `PUT /me/password` |
| Jogos | `GET /games`, `/games/search`, `/games/trending`, `/games/:id`, `/games/:id/reviews` |
| Biblioteca | `GET /library/games`, `/library/favorites`, `/library/lists` e variações de escrita |
| Reviews | `POST /reviews/game/:gameId`, `PATCH, DELETE /reviews/:id`, `POST /reviews/:id/reports` |
| Social | `GET /search/users`, `GET /users/:username`, `POST, DELETE /social/:username/follow`, `GET /social/feed` |
| Notificações | `GET /notification`, `PATCH /notification/read-all` e variações |
| Admin e master | `/admin/*` (admin ou master), `/master/*` (somente master) |

Há também uma collection do Postman em `backend/postman/nexo-api.postman_collection.json`, já configurada para `http://127.0.0.1:3000/api`.

## Frontend

O app é feito com Expo e roda em iOS, Android e web a partir da mesma base de código.

```bash
cd frontend
npm install
npm start          # menu interativo do Expo
npm run android    # abre no Android
npm run ios        # abre no iOS
npm run web        # abre no navegador
npm run lint       # ESLint
```

### Configurando a URL da API

O cliente HTTP (`frontend/services/api.ts`) resolve o endereço da API nesta ordem:

1. `EXPO_PUBLIC_API_URL`, se definida;
2. o host do servidor Expo atual, na porta 3000 (útil em celular na mesma rede);
3. `http://localhost:3000/api`.

Para apontar para um backend publicado, crie `frontend/.env`:

```env
EXPO_PUBLIC_API_URL=https://api.exemplo.com/api
```

Arquivos enviados (avatar e banner) são servidos pela origem da API, não por `/api`. O app já resolve isso em `resolveMediaUrl`.

### Telas

| Rota | Tela |
|---|---|
| `/(auth)/login`, `/(auth)/register` | Entrar e criar conta |
| `/(tabs)/home` | Início: destaque, carrosséis e atividade |
| `/(tabs)/search-users` | Busca de usuários |
| `/(tabs)/nexo-avaliar-jogo`, `/(tabs)/rate-game` | Avaliar um jogo |
| `/(tabs)/profile`, `/(tabs)/edit-profile` | Perfil próprio e edição |
| `/games/[id]` | Detalhe do jogo |
| `/list/[id]` | Detalhe de uma lista |
| `/social/[username]` | Perfil público de outro usuário |

## Testes e qualidade

Os testes do backend são de integração (Vitest) e rodam contra um PostgreSQL real. Para rodá-los localmente, tenha um banco de teste e exporte as variáveis do CI:

```bash
cd backend

export NODE_ENV=test
export DATABASE_URL='postgresql://postgres:postgres@localhost:5432/nexo_test?schema=public'
export SECRET=ci-only-secret-with-at-least-32-characters
export TOKEN_TYPE=Bearer TOKEN_EXPIRES=15m REFRESH_TOKEN_EXPIRES=7d

npm run migrate:deploy
npm run sync:seeds
npm test
```

Um PostgreSQL descartável pode ser criado com:

```bash
docker run -d --rm --name nexo-test-db \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=nexo_test \
  -p 5432:5432 postgres:16-alpine
```

Antes de abrir um PR, rode o mesmo que o CI roda:

```bash
npm run format:check
npm run typecheck
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

Se o `format:check` falhar, `npm run format` corrige automaticamente.

## CI/CD

A pipeline fica em [`.github/workflows/nexo_ci.yml`](.github/workflows/nexo_ci.yml) e roda em pushes para `main` e `develop` e em pull requests para `main`.

| Job | Passos |
|---|---|
| `verify` | `npm ci`, `npm audit` (dependências de produção, severidade alta), `prisma generate`, checagem de formatação, typecheck, migrations em um PostgreSQL 16 vazio, seeds, testes, build e verificação de drift entre migrations e `schema.prisma` |
| `docker` | Constrói a imagem Docker da API (depois do `verify`) |

Se a pipeline falhar:

- **Formatação:** rode `npm run format` em `backend/` e faça commit.
- **`npm audit`:** novas vulnerabilidades podem aparecer sem nenhuma mudança no código. As dependências estão com versão exata; atualize os pacotes citados pelo audit e rode os testes.
- **Drift de migrations:** se você mexeu em `schema.prisma`, crie a migration correspondente com `npm run migrate -- nome`.

Existe ainda um `backend/scripts/azure-pipelines.yml` equivalente para Azure Pipelines.

## Deploy

O backend é publicado com Docker. O `docker-compose.yml` contém o PostgreSQL, um job de migrations/seeds que precisa concluir antes da API subir, a API (apenas JavaScript compilado) e um perfil `tools` para backup e restore.

```bash
cd backend
./scripts/deploy.sh             # valida, faz backup, rebuilda e sobe tudo
./scripts/deploy.sh --pull      # atualiza o checkout Git antes (árvore limpa)
./scripts/deploy.sh --no-backup # pula o backup (ambientes descartáveis)
```

O script nunca apaga volumes. Em produção:

- encerre TLS no reverse proxy ou ingress e informe os proxies em `TRUST_PROXY`;
- configure `CORS_ORIGINS` com as origens reais do app;
- use `MIGRATION_DATABASE_URL` (dono do schema) e `APP_DATABASE_URL` (role limitada a DML) separados;
- agende `npm run sync:games:prod` para manter o catálogo atualizado.

### Backup e restore

```bash
docker compose --profile tools run --rm db-tools
docker compose --profile tools run --rm db-tools /scripts/restore.sh /backups/nexo_arquivo.sql.gz
```

O restore deve apontar para um banco vazio. Detalhes e agendamento por cron estão em [`backend/README.md`](backend/README.md#backup-e-restore).

> O baseline de migrations é destinado a bancos novos. Para preservar dados de uma instalação anterior, crie e valide uma migration incremental antes do deploy. Não use `prisma db push` em ambientes persistentes.

## Segurança

- Senhas com Argon2; tokens de recuperação armazenados somente como hash.
- Refresh token rotativo com revogação por sessão; trocar a senha revoga as demais sessões.
- Uploads validados por magic bytes, com nome original ignorado e limite de dois arquivos de 5 MB.
- Rate limiting, CORS restrito e suporte a proxy confiável configurável.
- Constraints no banco para nota de review, progresso e contadores, e prevenção de seguir a si mesmo.
- Credenciais, `.env` e certificados não são versionados.

Encontrou uma vulnerabilidade? Não abra uma issue pública; avise os mantenedores diretamente.

## Contribuindo

1. Crie uma branch a partir de `main` (`feat/...`, `fix/...`).
2. Faça as mudanças com testes quando alterar o backend.
3. Rode `npm run format`, `npm run typecheck` e `npm test` em `backend/`, e `npm run lint` em `frontend/`.
4. Abra um pull request para `main` e aguarde a pipeline passar.

Alterações no `schema.prisma` precisam vir com a migration correspondente.

## Licença

Distribuído sob a licença MIT. Veja o arquivo [`LICENSE`](LICENSE).

## Documentação adicional

- [`backend/README.md`](backend/README.md): API completa, Docker, backup e operação.
- Swagger UI: `http://localhost:3000/docs` com a API rodando.
- [`backend/postman/`](backend/postman): collection do Postman.
