FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN npm install
COPY apps/web ./apps/web
RUN npm run build --workspace @modelguard/web
EXPOSE 5173
CMD ["npm","run","dev","--workspace","@modelguard/web","--","--host","0.0.0.0"]
