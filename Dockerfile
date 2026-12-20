FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY apps apps
COPY packages packages
COPY scripts scripts
COPY tsconfig.json .
RUN npm run build
FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build --chown=node:node /app/dist .
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 LABS_DB=/app/data/labs.sqlite
USER node
EXPOSE 3000
CMD ["node","apps/server/index.js"]

