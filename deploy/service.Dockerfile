# The enquiry service. Build from the repository's top folder.
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS packages
WORKDIR /app/service
COPY service/package.json service/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
# Not needed to run, and one thing less to keep safe
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* /usr/local/bin/yarn*
WORKDIR /app/service
ENV NODE_ENV=production HOST=0.0.0.0 DATA_DIR=/data
COPY shared /app/shared
COPY --from=packages /app/service/node_modules node_modules
COPY service/package.json ./
COPY service/src src
USER 10001:10001
CMD ["node", "--disable-warning=ExperimentalWarning", "src/main.ts"]
