# Imagem de produção da API. Montar na raiz do repositório:
#   docker build -f backend/Dockerfile -t maluvya-api .
FROM node:26-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY app/package.json app/
COPY backend/package.json backend/
COPY content/package.json content/
COPY contrato/package.json contrato/
COPY scripts/package.json scripts/
# --ignore-scripts: o "prepare" da raiz mexe no git, que não existe aqui.
RUN npm ci --omit=dev --ignore-scripts --workspace @maluvya/backend

FROM node:26-slim
ENV NODE_ENV=production PORT=4000
WORKDIR /app
COPY --from=deps /app/node_modules node_modules
COPY backend/package.json backend/
COPY backend/src backend/src
WORKDIR /app/backend
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/saude`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--disable-warning=ExperimentalWarning", "src/principal/main.ts"]
