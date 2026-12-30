FROM node:26-bookworm-slim AS build
WORKDIR /app
COPY services/api/package*.json ./
RUN npm ci --no-audit --no-fund
COPY services/api/tsconfig.json ./
COPY services/api/src ./src
RUN npm run build && npm prune --omit=dev --no-audit --no-fund
FROM node:26-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY services/api/package.json ./
COPY services/api/migrations ./migrations
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
