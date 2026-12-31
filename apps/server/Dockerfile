FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/server/package.json apps/server/tsconfig.json ./apps/server/

RUN npm ci --workspace=@lightwars/shared --workspace=@lightwars/server --include-workspace-root=false

COPY packages/shared/src ./packages/shared/src
COPY apps/server/src ./apps/server/src

RUN npm run build -w @lightwars/shared && npm run build -w @lightwars/server

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder --chown=node:node /app/package.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/packages/shared/package.json ./packages/shared/
COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/apps/server/package.json ./apps/server/
COPY --from=builder --chown=node:node /app/apps/server/dist ./apps/server/dist

USER node
EXPOSE 4000
CMD ["node", "apps/server/dist/index.js"]
