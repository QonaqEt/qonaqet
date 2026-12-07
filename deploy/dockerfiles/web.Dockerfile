# syntax=docker/dockerfile:1
# Veb app-larının ortaq Dockerfile-ı (E19-T10). Bir app seçilir:
#
#   docker build -f deploy/dockerfiles/web.Dockerfile --build-arg APP=landing .
#
# APP: landing | business-portal | admin
# - landing: Angular SSR (öz node:http serveri, web/projects/landing/src/server.ts), port 4000;
# - business-portal, admin: statik fayllar öz asılılıqsız serverimizlə (web/tools/serve/portal-server.mjs), port 8080.
# Hər ikisi `/api/**`-i API_BASE_URL-ə ötürür. Image-lər konkret versiya ilə pinlənib (latest yoxdur); runtime non-root (`node`).
# Runtime-da node_modules yoxdur: SSR serveri build zamanı bütün asılılıqları bundle edir, portal serveri yalnız node: modulları işlədir.

ARG NODE_IMAGE=node:22.23.5-alpine

FROM ${NODE_IMAGE} AS build
ARG APP
RUN case "${APP}" in landing|business-portal|admin) ;; *) echo "APP build arqumenti: landing | business-portal | admin" >&2; exit 1;; esac
ENV CI=true NG_CLI_ANALYTICS=false npm_config_fund=false npm_config_audit=false
WORKDIR /src

# Design token-lər (tokens.json → CSS dəyişənləri): generasiya olunur, git-də deyil.
COPY design-tokens/package.json design-tokens/package-lock.json design-tokens/
RUN cd design-tokens && npm ci
COPY design-tokens/ design-tokens/
RUN cd design-tokens && npm run build

# Əvvəl yalnız lock fayl: kod dəyişəndə paket qatı keşdən gəlir.
COPY web/package.json web/package-lock.json web/
RUN cd web && npm ci
COPY web/ web/
RUN cd web && npm run generate:api && npx ng build "${APP}" --configuration production

# Runtime-a yalnız lazım olan qovluq: landing → dist/landing (server + browser), portal → dist/<app>/browser.
RUN mkdir /out \
    && if [ "${APP}" = landing ]; then cp -r web/dist/landing/. /out/; else cp -r "web/dist/${APP}/browser" /out/browser && cp web/tools/serve/portal-server.mjs /out/; fi

FROM ${NODE_IMAGE} AS runtime
ARG APP
ENV NODE_ENV=production APP=${APP}
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
# Port: landing 4000, portallar 8080 (docker-compose.yml ilə eyni); PORT dəyişəni ilə dəyişdirilə bilər.
# Busybox `wget` alpine image-dədir (curl yoxdur).
EXPOSE 4000 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=6 \
  CMD port="${PORT:-$([ "$APP" = landing ] && echo 4000 || echo 8080)}"; wget -q -O /dev/null "http://127.0.0.1:${port}/healthz" || exit 1
CMD ["sh", "-c", "if [ \"$APP\" = landing ]; then PORT=\"${PORT:-4000}\" exec node server/server.mjs; else PORT=\"${PORT:-8080}\" exec node portal-server.mjs /app/browser; fi"]
