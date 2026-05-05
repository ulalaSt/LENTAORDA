FROM node:20-bookworm-slim AS build
WORKDIR /app

COPY package*.json tsconfig.json ./
RUN npm ci

COPY src ./src
RUN npm run build

FROM node:20-bookworm-slim AS runtime
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

ENV PORT=8080
ENV DB_PATH=/data/state.db
EXPOSE 8080

CMD ["node", "dist/index.js"]
