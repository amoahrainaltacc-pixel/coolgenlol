FROM node:20-alpine
WORKDIR /app

# Install dependencies first (cached layer)
COPY package.json ./
RUN npm install

# Copy source
COPY src/ ./src/
COPY tsconfig.json ./

CMD ["npx", "tsx", "src/index.ts"]
