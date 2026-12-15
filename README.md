# Site e catálogo Starfil

Catálogo de filtros com busca por código, equivalência e veículo, e área admin
com importação de planilhas e imagens pelo FTP.

Stack: Next.js 16 (App Router), PostgreSQL 16 com `pg_trgm` e `unaccent`,
Drizzle ORM, Tailwind CSS 4, ExcelJS.

## Rodar localmente

```bash
cp .env.example .env          # ajuste DATABASE_URL
npm install
npm run db:migrate            # cria extensões e tabelas
npm run fixture               # gera fixtures/amostra-legado.xlsx (amostra da planilha pública)
npm run import -- fixtures/amostra-legado.xlsx
npm run dev
```

`npm run import -- planilha.xlsx --dry-run` só valida e mostra o resumo, sem gravar.

## Estrutura

| Caminho | O que é |
|---|---|
| `src/db/schema.ts` | Modelo de dados: produtos, especificações, equivalências, montadoras, veículos, aplicações, imagens, importações, usuários |
| `src/lib/import/legacy.ts` | Leitura da planilha do site atual (abas AUTO, CAMINHÃO, TRATOR, COLHEITADEIRA, ONIBUS) |
| `src/lib/import/apply.ts` | Gravação da importação numa transação |
| `src/lib/catalog.ts` | Consultas do site: busca por código, produto, cascata de veículo |
| `src/app/` | Páginas: home, `/busca`, `/produto/[slug]`, `/veiculos`, `/catalogo/[tipo]` e `/admin` |
| `src/lib/images/` | Leitura da pasta do FTP e geração de WebP (thumb, card, zoom) |

## Planilha atual: o que o importador trata

- Anos como data do Excel, ano com 4 ou 2 dígitos, `77>`, `01/00`, `>` e `-`.
- O primeiro `COMBUSTÍVEL` é o tipo de combustível; o segundo é o filtro.
- Aba TRATOR sem coluna MONTADORA: linhas que começam com uma montadora conhecida são lidas no formato da aba COLHEITADEIRA; as demais vão para "Não informada" com aviso.
- Grafias de montadora unificadas (`GENERAL MOTORS` → Chevrolet, `MERCEDES BENZ` → Mercedes-Benz).

## Admin

```bash
npm run user -- email@starfil.com.br "Nome" senha-forte admin   # cria um usuário
```

Em `/admin`: importar planilha (com conferência antes de gravar), histórico de importações e imagens.

## Imagens do FTP

`npm run images` lê `IMAGES_SOURCE_DIR`, liga cada arquivo ao produto pelo nome
(`FPL2204.jpg`, `FPL2204_2.jpg`, `FPL2204_desenho.jpg`) e gera WebP em
`IMAGES_OUTPUT_DIR`. No servidor, agendar no cron a cada 5 minutos. Para testar:
`npm run fixture:images && npm run images`.

## Homologação na Vercel

- O script `vercel-build` aplica as migrações (`scripts/setup-db.mts`) antes do `next build`.
- Variáveis: `DATABASE_URL` (vem da integração Neon), `AUTH_SECRET`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` (cria o primeiro administrador no deploy).
- As fotos do FTP não funcionam na Vercel (sem disco permanente); ficam para o servidor definitivo.
