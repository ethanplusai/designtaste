FROM node:24-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS api
WORKDIR /app
COPY package.json ./
COPY api api
COPY lib lib
COPY apps/gallery/sites.json apps/gallery/repo-stars.mjs \
     apps/gallery/typefaces.mjs apps/gallery/color-data.mjs \
     apps/gallery/palette-data.mjs apps/gallery/nature.json apps/gallery/
COPY hosting/server.mjs hosting/
USER node
CMD ["node", "hosting/server.mjs"]

FROM node:24-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY scripts scripts
COPY lib lib
COPY api api
COPY apps/gallery apps/gallery
RUN npm run build && find apps/gallery/out -name "*.html" -exec sed -i '/_vercel\/insights\/script.js/d' {} + && node scripts/check-gallery.mjs

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS web
COPY --from=build /app/apps/gallery/out /srv
COPY hosting/Caddyfile /etc/caddy/Caddyfile
RUN caddy validate --config /etc/caddy/Caddyfile
