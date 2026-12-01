# client vue per a produccio (HUG-05)
# etapa 1 compila amb vite, etapa 2 serveix dist/ amb nginx

FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# vite posa la url del servidor dins del codi quan compila, per aixo va com a ARG
ARG VITE_SERVER_URL
ENV VITE_SERVER_URL=$VITE_SERVER_URL
RUN npm run build


FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
