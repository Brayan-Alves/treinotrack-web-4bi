# O build roda a partir da raiz do projeto (ver docker-compose.yml),
# porque a imagem precisa das pastas backend/ e frontend/.
FROM node:22-alpine
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm install --omit=dev
COPY backend/ ./
COPY frontend/ ../frontend/
EXPOSE 3000
CMD ["npm", "start"]
