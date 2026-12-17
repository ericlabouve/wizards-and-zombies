FROM node:22-bookworm-slim AS build
WORKDIR /src
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY build.mjs ./
COPY Server/wire.mjs Server/replay.mjs Server/requests.mjs Server/summons.mjs Server/creation.mjs Server/power.mjs Server/generationSettings.mjs Server/
COPY Web Web
COPY Source Source
COPY Content Content
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
COPY --from=build /src/node_modules/ws ./node_modules/ws
COPY --from=build /src/node_modules/quickjs-emscripten-core ./node_modules/quickjs-emscripten-core
COPY --from=build /src/node_modules/@jitl ./node_modules/@jitl
COPY Server/*.mjs Server/
COPY --from=build ["/src/Play Nightward.html","./"]
RUN mkdir -p /var/lib/nightward && chown node:node /var/lib/nightward
USER node
CMD ["node","Server/server.mjs"]
