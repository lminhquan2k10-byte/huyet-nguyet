FROM node:22-bookworm-slim

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_FILE=/var/data/database.json

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev

COPY roles.js aiBot.js storage.js server.js ./
COPY public ./public
COPY scripts ./scripts

RUN mkdir -p /var/data \
  && chown -R node:node /app /var/data

USER node

VOLUME ["/var/data"]

EXPOSE 3000

CMD ["node", "server.js"]