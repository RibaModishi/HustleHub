# API image. Secrets come from the environment at runtime — never bake .env into the image.
# Person 2: build with `docker build -t hustlehub-api .` from this folder, then run with
# MONGO_URI and JWT_SECRET (see person2-ci-commands.txt).
FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

# Run as the unprivileged user the node image provides, not as root.
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "index.js"]
