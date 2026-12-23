FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY scripts/prepare-map.mjs scripts/
RUN npm ci
COPY . .
# Builds the search database from data/, then the site.
RUN STANDALONE=1 npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 PLACES_DB=/app/places.db LIVE_DB=file:/data/live.db
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/.data/places.db ./places.db
COPY --from=build /app/scripts/host.ts ./scripts/host.ts
RUN mkdir /data && chown node /data
USER node
# Reports, campuses and the signing secret live here. Keep this volume and back it up.
VOLUME /data
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
