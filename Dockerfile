# --- Construction ---
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
# Valeurs factices : SvelteKit vérifie les variables pendant la construction ;
# les vraies sont lues au démarrage du conteneur.
RUN DATABASE_URL=postgres://build@localhost/build \
	ENCRYPTION_KEY=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
	npm run build && npm prune --omit=dev

# --- Exécution ---
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY --from=build /app/drizzle ./drizzle
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
	CMD wget -q -O /dev/null http://127.0.0.1:3000/login || exit 1
CMD ["node", "build"]
