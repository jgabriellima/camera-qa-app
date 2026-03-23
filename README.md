# Camera QA App

Aplicação web para capturar frames de câmera IP, analisar questões técnicas usando GPT-4 Vision e exibir a resposta correta. **Agora com controles de zoom (PTZ)** para ajuste fino da posição da câmera. Otimizada para uso em Kindle (tela e-ink).

## Funcionalidades

- **Captura automática** de frames da câmera IP a cada X segundos (configurável)
- **Análise com IA** usando GPT-4 Vision para detectar questões técnicas
- **Controles de Zoom (PTZ)** - Ajuste o zoom diretamente pela interface web
- **Zoom Digital** para câmeras sem PTZ (ex: celular com IP Webcam)
- **Interface otimizada** para Kindle (alto contraste, fontes grandes, e-ink friendly)
- **Timer visual** com contagem regressiva para próxima captura
- **Armazenamento local** do IP da câmera (não precisa configurar toda vez)
- **Detecção explícita** quando não há questão ("NOT DETECTED" em destaque)
- **Captura manual** a qualquer momento
- **Suporte a múltiplos fabricantes** de câmeras IP + IP Webcam (Android)

## Como Funciona

1. A câmera IP (ou celular com IP Webcam) aponta para um monitor com questões
2. Use os **controles de zoom** para ajustar a posição exata da questão
3. A cada X segundos, a aplicação captura um frame da câmera
4. O frame é enviado para a API da OpenAI (GPT-4 Vision)
5. A IA analisa se há uma questão técnica na imagem
6. Se detectar: exibe a alternativa correta (A, B, C, D ou E)
7. Se não detectar: exibe "NOT DETECTED" em destaque

## Requisitos

- Node.js 18+
- **Câmera IP** com acesso via HTTP (snapshot MJPEG) **OU**
- **Celular Android** com app [IP Webcam](https://play.google.com/store/apps/details?id=com.pas.webcam)
- Chave de API da OpenAI

## Instalação Local

```bash
# Clonar ou extrair o projeto
cd camera-qa-app

# Instalar dependencias
npm install

# Configurar variáveis de ambiente
cp .env.example .env
# Edite .env e adicione sua OPENAI_API_KEY

# Iniciar servidor
npm start
```

Acesse: `http://localhost:3000`

## Deploy no Railway

### 1. Criar conta e projeto no Railway

1. Acesse [railway.app](https://railway.app) e crie uma conta
2. Clique em "New Project" → "Deploy from GitHub repo"
3. Conecte seu repositório GitHub ou faça upload do código

### 2. Configurar variáveis de ambiente

No painel do Railway:
1. Vá em "Variables"
2. Adicione: `OPENAI_API_KEY` = sua chave da OpenAI
3. Adicione: `NODE_ENV` = `production`

### 3. Deploy

O Railway detectará automaticamente o `Procfile` e fará o deploy.

### 4. Acessar

Após o deploy, o Railway fornecerá uma URL pública (ex: `https://seu-app.up.railway.app`).

---

## 📱 Usando com IP Webcam (Android)

O **IP Webcam** é um app gratuito que transforma seu celular Android em uma câmera IP.

### Configuração no Celular (Redmi 8)

1. Instale o app **IP Webcam** da Play Store
2. Abra o app e clique em **"Start server"**
3. Anote o IP exibido (ex: `192.168.1.50:8080`)
4. Posicione o celular apontando para o monitor com as questões
5. **Dica**: Use um suporte para manter o celular estável

### Configuração no App Camera QA

1. Acesse a URL da aplicação (Railway)
2. No campo **IP da Câmera**, digite o IP do IP Webcam (ex: `192.168.1.50:8080`)
3. Em **Tipo de Câmera**, selecione **"📱 IP Webcam (Android)"**
4. Clique em **"Salvar Configuração"**

### Zoom com IP Webcam

O IP Webcam **não tem zoom óptico**, então o app usa **zoom digital** (crop da imagem):

- **ZOOM IN (+)** - Aproxima cortando as bordas da imagem
- **ZOOM OUT (−)** - Volta ao campo de visão completo
- **Máximo**: 5 níveis de zoom digital

**Importante**: O zoom digital reduz a resolução aparente, então posicione o celular próximo ao monitor para melhor resultado.

---

## Configuração da Câmera IP

### Formatos de URL Suportados (Snapshot)

A aplicação tenta automaticamente os seguintes endpoints comuns:

**IP Webcam (Android):**
- `http://IP/shot.jpg`
- `http://IP/shot.jpg?quality=100`
- `http://IP/photo.jpg`
- `http://IP/photoaf.jpg`

**Outras Câmeras:**
- `http://IP/snapshot.jpg`
- `http://IP/image.jpg`
- `http://IP/cgi-bin/snapshot.cgi`
- `http://IP/onvif/snapshot`
- `http://IP/video.cgi?resolution=VGA`
- `http://IP/snap.jpg`
- `http://IP/tmpfs/auto.jpg`
- `http://IP/capture`

### Tipos de Câmera Suportados

| Fabricante | Zoom | Tipo | Detecção Automática |
|------------|------|------|---------------------|
| **📱 IP Webcam** | ✅ Digital | Android App | ✅ |
| **Dahua** | ✅ Óptico | Câmera IP | ✅ |
| **Hikvision** | ✅ Óptico | Câmera IP | ✅ |
| **Foscam** | ✅ Óptico | Câmera IP | ✅ |
| **Genérica/ONVIF** | ⚠️ Variável | Câmera IP | ✅ |

### Configurando no App

1. Acesse a URL da aplicação
2. Informe o IP da câmera (ex: `192.168.1.100:8080`)
3. (Opcional) Usuário e senha se a câmera exigir autenticação
4. Selecione o **tipo de câmera** (ou deixe "Auto-detectar")
5. Defina o intervalo de captura (padrão: 10 segundos)
6. Clique em **"Salvar Configuração"**

O IP será salvo no navegador (localStorage).

---

## Controles de Zoom (PTZ)

Após configurar a câmera, você verá os **controles de zoom** na interface:

```
┌─────────────────────────────────────────┐
│         CONTROLES DE ZOOM               │
├─────────────────────────────────────────┤
│  [ZOOM OUT]  [ZOOM 0]  [ZOOM IN]        │
│                DIGITAL                  │
│  Status: Pronto                         │
└─────────────────────────────────────────┘
```

### Como usar:

1. **ZOOM OUT (−)** - Afasta o zoom (vê mais área)
2. **ZOOM IN (+)** - Aproxima o zoom (foco na questão)
3. **NÍVEL** - Mostra o nível atual de zoom (0 a 5 para digital, 0 a 10 para óptico)
4. **Tipo** - Indica se é zoom "DIGITAL" ou "ÓPTICO"

### Dica:
- Após cada ajuste de zoom, a câmera **captura automaticamente** um novo frame após 1 segundo
- Isso permite ver imediatamente o resultado do ajuste

---

## Uso no Kindle

1. No Kindle, abra o navegador experimental
2. Acesse a URL da aplicação (Railway)
3. Configure o IP da câmera
4. Use os **controles de zoom** para posicionar a questão corretamente
5. A tela mostrará:
   - **Topo**: Controles de zoom + nível atual + tipo
   - **Meio**: Timer com segundos restantes
   - **Abaixo**: Último frame capturado
   - **Base**: Resposta detectada ou "NOT DETECTED"

### Dicas para Kindle

- Use Wi-Fi estável
- A tela atualiza a cada segundo (refresh parcial)
- Para atualização completa, use "Capturar Agora"
- **Ajuste o zoom antes** de iniciar as questões

---

## Estrutura do Projeto

```
camera-qa-app/
├── server.js              # Backend Express (com PTZ + IP Webcam)
├── package.json           # Dependências
├── Procfile              # Configuração Railway
├── railway.toml          # Configuração Railway
├── nixpacks.toml         # Dependências nativas (sharp)
├── Dockerfile            # Alternativa Docker
├── docker-compose.yml    # Teste local com Docker
├── .env.example          # Exemplo de variáveis
├── .gitignore            # Arquivos ignorados
├── test-server.js        # Testes da API
├── README.md             # Este arquivo
├── DEPLOY.md             # Guia de deploy detalhado
└── public/               # Frontend estático
    ├── index.html        # Página principal
    ├── style.css         # Estilos (e-ink optimized)
    └── app.js            # Lógica frontend
```

## API Endpoints

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/health` | Health check |
| POST | `/api/config` | Configurar câmera |
| GET | `/api/config` | Obter configuração atual |
| POST | `/api/capture` | Capturar e analisar frame |
| GET | `/api/last-result` | Obter último resultado |
| POST | `/api/ptz/zoom/in` | Zoom in |
| POST | `/api/ptz/zoom/out` | Zoom out |
| POST | `/api/ptz/zoom/reset` | Reset zoom level |
| GET | `/api/ptz/status` | Status do PTZ |

## Variáveis de Ambiente

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `OPENAI_API_KEY` | Sim | Chave da API OpenAI |
| `PORT` | Não | Porta do servidor (padrão: 3000) |
| `NODE_ENV` | Não | Ambiente (development/production) |

---

## Solução de Problemas

### "Erro ao capturar frame"
- Verifique se o IP da câmera está correto
- Teste o acesso direto no navegador: `http://SEU_IP/shot.jpg` (IP Webcam)
- Verifique se o celular e o servidor estão na mesma rede Wi-Fi
- Verifique se a câmera permite acesso sem autenticação

### Zoom não funciona
- **IP Webcam**: O zoom é digital (crop), não afeta a câmera fisicamente
- **Câmeras PTZ**: Verifique se selecionou o tipo correto (Dahua, Hikvision, etc.)
- Verifique se o usuário tem permissões de PTZ

### "NOT DETECTED" sempre
- Verifique se a questão está clara na imagem
- **Ajuste o zoom** para focar melhor na questão
- Aumente a iluminação do ambiente
- Posicione o celular/câmera mais próximo do monitor

### Erro de API OpenAI
- Verifique se a `OPENAI_API_KEY` está configurada
- Verifique o saldo da conta OpenAI

---

## Tecnologias

- **Backend**: Node.js, Express
- **Processamento de Imagem**: Sharp (crop para zoom digital)
- **PTZ Control**: HTTP APIs (Dahua, Hikvision, Foscam, ONVIF, IP Webcam)
- **IA**: OpenAI GPT-4 Vision API
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Deploy**: Railway

## Licença

MIT
