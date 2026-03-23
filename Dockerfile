# Dockerfile para Camera QA App
# Multi-stage build para otimização

FROM node:20-alpine

# Instalar dependências do sistema para sharp
RUN apk add --no-cache \
    vips-dev \
    fftw-dev \
    build-base \
    python3

# Criar diretório da aplicação
WORKDIR /app

# Copiar package.json primeiro (cache de camadas)
COPY package*.json ./

# Instalar dependências
RUN npm install && \
    npm rebuild sharp --build-from-source

# Copiar código fonte
COPY . .

# Expor porta
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/health', (r) => r.statusCode === 200 ? process.exit(0) : process.exit(1))"

# Comando de inicialização
CMD ["node", "server.js"]
