FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node package.json server.mjs index.html ./
COPY --chown=node:node lib ./lib
COPY --chown=node:node src ./src
COPY --chown=node:node vendor ./vendor
COPY --chown=node:node scripts ./scripts
RUN mkdir -p /app/.data && chown node:node /app/.data
USER node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5173
EXPOSE 5173
CMD ["node", "server.mjs"]
