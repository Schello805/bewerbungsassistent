FROM node:22-bookworm-slim AS build

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build \
  && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime
ARG BUILD_COUNT
ARG BUILD_HASH
ENV BUILD_COUNT=$BUILD_COUNT BUILD_HASH=$BUILD_HASH

WORKDIR /app
ENV NODE_ENV=production \
    PORT=80 \
    HOST=0.0.0.0 \
    STORAGE_DIR=/app/storage

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates tesseract-ocr tesseract-ocr-deu tesseract-ocr-eng \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /app/storage

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server ./server
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public

EXPOSE 80
CMD ["npm", "start"]
