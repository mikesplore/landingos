FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist/landing-os/browser ./dist/landing-os/browser
COPY server.mjs ./server.mjs
EXPOSE 8080
CMD ["node", "server.mjs"]
