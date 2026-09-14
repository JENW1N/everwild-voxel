# Deploy Everwild on Replit

This repository includes the browser game, local assets, real multiplayer server, automatic matches, spectator cameras, account sign-in, and persistent storage. No Sites backend or ChatGPT login is required for the standalone server.

## Import and publish

1. In Replit, import **JENW1N/everwild-voxel** from GitHub. Connect the GitHub account that can access this private repository.
2. Use **Node.js 24 or newer**. The included `.replit` selects Node 24, installs the locked dependencies, builds, and starts the server on port 3000. For the first editor preview, run `npx --yes pnpm@10.26.1 install --frozen-lockfile`, then press Run.
3. Provision a persistent **PostgreSQL database for production**. Set its connection string as the Publishing secret `DATABASE_URL`. Use the production database URL, not your development database. Tables initialize on startup. Uploaded skins also save in PostgreSQL, so a separate object-storage service is unnecessary.
4. Choose **Reserved VM → Web server**, with **one server process / one instance**. This server owns its rooms in memory. Do not use Autoscale, clustering, or several replicas with this implementation. Choose a region close to your players before the first publish.
5. Set `NODE_ENV=production` and `PORT=3000`. The supplied deployment command also sets production mode. Optionally set `PUBLIC_ORIGIN` to your exact HTTPS address, without a trailing slash; otherwise the server uses the request host. Replit terminates HTTPS and the game connects to WSS on the same host.
6. Publish. Open the published URL, choose Multiplayer, create an account, choose a player name, and join. A second player starts a two-minute countdown; four players shorten it to 30 seconds. No administrator is needed to start matches.

The `.replit` build command and start command are already configured. If the Publishing UI asks for them:

```sh
# Build (Replit installs the locked dependencies first)
npx --yes pnpm@10.26.1 run build

# Run (production environment)
node scripts/serve-production.mjs
```

The root page is the game. `/healthz` should return `ok: true`, `realtime: true`, and `persistence: "postgres"` in production. Startup intentionally refuses production without a database so a republish cannot silently erase everything from a temporary local disk.

## Updating minecraftish.com

Pull `main` from the existing GitHub repository in Replit’s Git panel, then Republish the existing Reserved VM. Keep the production database and deployment secrets in place. Version 0.21.0 adds the complete solo Nether/End route and portal fixes for both solo and SMP; refresh the game tab after publishing. Existing browser saves upgrade when loaded. Editor preview details are in [REPLIT-EDITOR.md](REPLIT-EDITOR.md).

## Optional administrator

After creating your own account on the published game, open `/api/profile` in that same browser and copy your **accountId**. Put it in the Publishing secret `ADMIN_ACCOUNT_ID`, then republish and rejoin. That account receives manual Start Round / Return Everyone to Lobby controls. An account or player named `jenwin` does not grant privileges on this server. Leave the setting unset if automatic matches are sufficient.

Accounts use password hashes and expiring server-side sessions. Use a password you can retain; email recovery is not configured. Player names are permanent, unique, and distinct from sign-in account names.

## Saves, restarts, and deployment ownership

Profiles, accounts, sessions, skins, shared rooms, world edits, containers, progression, and player saves are persisted in PostgreSQL. Gameplay runs against a local memory projection to avoid a remote SQL round trip for every movement packet. The server checkpoints changed rows in atomic PostgreSQL transactions every second. Successful critical gameplay actions over WebSocket or HTTP wait for their checkpoint; account/profile changes also wait. Movement can roll back to the last completed checkpoint after an abrupt crash. During a database outage, new critical acknowledgements wait or fail; the server stops accepting gameplay if pending persistence is more than 15 seconds behind.

A graceful shutdown flushes outstanding changes. A newer deployment claims the database writer lease, preventing the older process from overwriting it. Players reconnect/rejoin after a restart. Use **different databases for editor preview and production**: opening an editor server against the production URL would claim the same lease and displace the published process. Keep managed database backups enabled. Do not delete or replace the database to deploy code updates.

This imports source, not the existing Sites-hosted database or accounts. Replit starts with its own shared worlds and accounts. Existing single-player browser saves remain separate. Production Sites data needs a separate authenticated migration if you want to transfer it later.

## Verify your deployment

Join from two browsers/accounts, confirm the countdown and movement, and check the browser Network panel has an open `/realtime` WebSocket. Join during a match to spectate; use [ / ], V, or the camera buttons. Build something in SMP, disconnect, and restart the deployment; rejoin to check the build and inventory. Repeat from another network to measure actual network latency. The local CPU regression dropped from roughly 285 ms to below 1 ms after cache warmup; this does not predict your players' internet ping. Region, database latency, network quality, and player count still matter. The configured 64-player cap is not a tested capacity guarantee.

## Development and tests

```sh
npx --yes pnpm@10.26.1 install --frozen-lockfile
npx --yes pnpm@10.26.1 test
npx --yes pnpm@10.26.1 build
node scripts/serve-production.mjs
```

Without `DATABASE_URL` in development, local data is under `.local/portable/`. Do not publish that directory. For the real PostgreSQL durability tests, set `PORTABLE_TEST_DATABASE_URL` to an isolated test database; the tests use temporary schemas. GitHub Actions runs those tests with a disposable PostgreSQL service. The Dockerfile is an alternative Node 24 runtime and still requires `DATABASE_URL` in production.

## Replit reference

Replit documents the [configuration and build/run commands](https://docs.replit.com/features/project-setup/configuration), [Reserved VM deployment type](https://docs.replit.com/features/publishing/deployment-types), [separate development and production databases](https://docs.replit.com/features/data-and-storage/development-and-production), [nonpersistent published filesystem](https://docs.replit.com/build/troubleshooting), and [region selection](https://docs.replit.com/features/publishing/project-geography).
