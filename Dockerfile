FROM node:24-bookworm-slim
WORKDIR /app
RUN npm install --global pnpm@11.19.0
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile
COPY --chown=node:node dist ./dist
COPY --chown=node:node server ./server
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node drizzle ./drizzle
RUN mkdir -p /app/.local && chown node:node /app/.local
USER node
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["node", "scripts/serve-production.mjs"]
