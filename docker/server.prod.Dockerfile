# servidor node per a produccio (HUG-05)
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# primer nomes els package*.json: si no canvien, docker reaprofita la capa del npm ci
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# el que no s'ha de copiar esta al .dockerignore de l'arrel
COPY . .

# fotos de perfil pujades (van a un volum). es l'unica carpeta on el servidor pot escriure
RUN mkdir -p uploads && chown node:node uploads

# l'usuari node ja ve amb la imatge, aixi no corre com a root
USER node

EXPOSE 3000
# si el fitxer d'entrada del servidor canvia de lloc, s'ha de canviar aqui i a server.dev.Dockerfile
CMD ["node", "server/server.js"]
