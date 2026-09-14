## Run in the Replit editor

The project uses Node.js 24 and pnpm 10.26.1. Install dependencies once with
`npx --yes pnpm@10.26.1 install --frozen-lockfile`, then run
`PORT=5000 node scripts/serve-production.mjs`.

The configured **Start application** workflow runs this command and opens the web
preview on port 5000.

Development preview does not require secrets. Without `DATABASE_URL`, accounts and
world data are stored under `.local/portable/`. Production publishing should use a
separate PostgreSQL database as described in `REPLIT.md`.