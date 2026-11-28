# ShopLite mock storefront
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server.mjs ./
COPY data ./data
COPY public ./public

USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --retries=10 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "server.mjs"]
