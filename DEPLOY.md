# Guia de Deploy no Railway

## Opção 1: Deploy via GitHub (Recomendado)

### Passo 1: Criar repositório no GitHub

```bash
# No diretório do projeto
git init
git add .
git commit -m "Initial commit"

# Criar repo no GitHub e push
git remote add origin https://github.com/SEU_USUARIO/camera-qa-app.git
git push -u origin main
```

### Passo 2: Configurar no Railway

1. Acesse [railway.app](https://railway.app)
2. Clique em **"New"** → **"Project"**
3. Selecione **"Deploy from GitHub repo"**
4. Escolha o repositório `camera-qa-app`
5. Clique em **"Deploy"**

### Passo 3: Configurar Variáveis

1. No projeto Railway, clique na variável de serviço
2. Vá em **"Variables"** → **"New Variable"**
3. Adicione:
   - `OPENAI_API_KEY` = `sk-sua-chave-da-openai`
   - `NODE_ENV` = `production`

### Passo 4: Gerar Domínio

1. Vá em **"Settings"**
2. Em **"Public Networking"**, clique em **"Generate Domain"**
3. O Railway criará uma URL pública (ex: `https://camera-qa-app-production.up.railway.app`)

---

## Opção 2: Deploy via CLI do Railway

### Instalar CLI

```bash
npm install -g @railway/cli
```

### Login e Deploy

```bash
# No diretório do projeto
railway login
railway init
railway up

# Configurar variáveis
railway variables set OPENAI_API_KEY=sk-sua-chave
railway variables set NODE_ENV=production

# Gerar domínio
railway domain
```

---

## Opção 3: Deploy via Upload ZIP

1. Compacte todos os arquivos do projeto (exceto `node_modules` e `.env`)
2. No Railway, clique em **"New"** → **"Project"**
3. Selecione **"Upload"** e envie o ZIP
4. Configure as variáveis de ambiente
5. Gere o domínio público

---

## Verificação Pós-Deploy

Após o deploy, acesse:
- `https://sua-url.up.railway.app/health` → Deve retornar `{"status":"ok"}`

---

## Solução de Problemas no Railway

### Erro "Cannot find module"
```bash
# No Railway, vá em Settings → Deploy
# Adicione em "Start Command":
node server.js
```

### Erro com Sharp (processamento de imagem)
O arquivo `nixpacks.toml` já configura a biblioteca `vips` necessária.

Se persistir, adicione no Railway:
```toml
# railway.toml
[build]
builder = "nixpacks"
buildCommand = "npm install && npm rebuild sharp"
```

---

## Atualizar Deploy

Após fazer alterações no código:

```bash
git add .
git commit -m "Update"
git push
```

O Railway faz deploy automático a cada push.
