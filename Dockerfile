FROM node:22-slim

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json tsconfig.base.json tsconfig.json ./
COPY shared/package.json shared/tsconfig.json ./shared/
COPY server/package.json server/tsconfig.json ./server/
COPY client/package.json client/tsconfig.json ./client/

RUN npm ci

# Copy source & pre-staged game assets (assets_raw is excluded via .dockerignore)
COPY shared ./shared
COPY server ./server
COPY client ./client

# Build static Vite frontend into client/dist (served directly by server/src/index.ts)
RUN npm run build -w client

ENV NODE_ENV=production
ENV PORT=2567
ENV SAVE_DIR=/data/saves

RUN mkdir -p /data/saves

EXPOSE 2567

CMD ["npm", "run", "start", "-w", "server"]
