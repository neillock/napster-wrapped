# Production Dockerfile for Google Cloud Run / AI Studio Deploy
FROM node:22-slim AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json tsconfig.server.json vite.config.ts index.html metadata.json ./
COPY src ./src
COPY server ./server

RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server
COPY metadata.json ./metadata.json

USER node
EXPOSE 8080
CMD ["node", "dist-server/index.js"]
