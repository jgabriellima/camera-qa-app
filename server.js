const express = require('express');
const axios = require('axios');
const sharp = require('sharp');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Configurações
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const DEFAULT_INTERVAL = 10000; // 10 segundos

// Estado global
let cameraConfig = {
  ip: '',
  username: '',
  password: '',
  interval: DEFAULT_INTERVAL,
  lastFrame: null,
  lastResult: null,
  isProcessing: false,
  lastCaptureTime: null,
  cameraType: 'auto', // auto, ipwebcam, dahua, hikvision, foscam, generic
  ptzStatus: {
    zoomLevel: 0,       // 0 = sem zoom, 1-5 = zoom digital crescente
    isZooming: false,
    lastCommand: null,
    zoomDigital: true   // Indica se é zoom digital (crop)
  }
};

// ============================================
// CONFIGURAÇÃO DE AUTENTICAÇÃO
// ============================================

function getAuthConfig(extraHeaders = {}) {
  const config = {
    timeout: 10000,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      ...extraHeaders
    }
  };

  if (cameraConfig.username && cameraConfig.password) {
    config.auth = {
      username: cameraConfig.username,
      password: cameraConfig.password
    };
  }

  return config;
}

// ============================================
// DETECÇÃO DE TIPO DE CÂMERA
// ============================================

async function detectCameraType() {
  if (!cameraConfig.ip) return null;

  // Testar IP Webcam primeiro (Android)
  try {
    const response = await axios.get(
      `http://${cameraConfig.ip}/shot.jpg`, 
      { ...getAuthConfig(), timeout: 3000, responseType: 'arraybuffer' }
    );
    if (response.data && response.data.length > 1000) {
      console.log('Tipo de câmera detectado: ipwebcam (Android IP Webcam)');
      return 'ipwebcam';
    }
  } catch (err) {
    // Continuar para outros tipos
  }

  // Testar outros tipos
  const tests = [
    { type: 'dahua', url: `http://${cameraConfig.ip}/cgi-bin/magicBox.cgi?action=getMachineName` },
    { type: 'hikvision', url: `http://${cameraConfig.ip}/ISAPI/System/deviceInfo` },
    { type: 'foscam', url: `http://${cameraConfig.ip}/cgi-bin/CGIProxy.fcgi?cmd=getDevInfo` },
  ];

  for (const test of tests) {
    try {
      const response = await axios.get(test.url, { ...getAuthConfig(), timeout: 3000 });
      if (response.status === 200) {
        console.log(`Tipo de câmera detectado: ${test.type}`);
        return test.type;
      }
    } catch (err) {
      continue;
    }
  }

  return 'generic';
}

// ============================================
// CAPTURA DE FRAME
// ============================================

async function captureFrameFromCamera() {
  try {
    if (!cameraConfig.ip) {
      throw new Error('IP da câmera não configurado');
    }

    // URLs específicas por tipo de câmera
    const snapshotUrlsByType = {
      ipwebcam: [
        `http://${cameraConfig.ip}/shot.jpg`,
        `http://${cameraConfig.ip}/shot.jpg?quality=100`,
        `http://${cameraConfig.ip}/photo.jpg`,
        `http://${cameraConfig.ip}/photoaf.jpg`,
        `http://${cameraConfig.ip}/video?frame=1`,
      ],
      dahua: [
        `http://${cameraConfig.ip}/cgi-bin/snapshot.cgi`,
        `http://${cameraConfig.ip}/snapshot.jpg`,
      ],
      hikvision: [
        `http://${cameraConfig.ip}/ISAPI/Streaming/channels/101/picture`,
        `http://${cameraConfig.ip}/onvif/snapshot`,
      ],
      foscam: [
        `http://${cameraConfig.ip}/cgi-bin/CGIProxy.fcgi?cmd=snapPicture2`,
        `http://${cameraConfig.ip}/snap.jpg`,
      ],
      generic: [
        `http://${cameraConfig.ip}/snapshot.jpg`,
        `http://${cameraConfig.ip}/image.jpg`,
        `http://${cameraConfig.ip}/snap.jpg`,
        `http://${cameraConfig.ip}/tmpfs/auto.jpg`,
        `http://${cameraConfig.ip}/capture`,
        `http://${cameraConfig.ip}/onvif/snapshot`,
      ]
    };

    // Selecionar URLs baseado no tipo
    let snapshotUrls = snapshotUrlsByType.generic;
    if (cameraConfig.cameraType === 'ipwebcam') {
      snapshotUrls = snapshotUrlsByType.ipwebcam;
    } else if (snapshotUrlsByType[cameraConfig.cameraType]) {
      snapshotUrls = snapshotUrlsByType[cameraConfig.cameraType];
    }

    let response = null;
    let lastError = null;

    for (const url of snapshotUrls) {
      try {
        const config = {
          timeout: 8000,
          responseType: 'arraybuffer',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        };

        if (cameraConfig.username && cameraConfig.password) {
          config.auth = {
            username: cameraConfig.username,
            password: cameraConfig.password
          };
        }

        response = await axios.get(url, config);
        
        if (response.data && response.data.length > 1000) {
          console.log(`Frame capturado com sucesso de: ${url}`);
          break;
        }
      } catch (err) {
        lastError = err.message;
        continue;
      }
    }

    if (!response || !response.data) {
      throw new Error(`Não foi possível capturar frame. Último erro: ${lastError}`);
    }

    // Processar imagem com sharp
    let processedImage = await sharp(response.data);
    const metadata = await processedImage.metadata();
    
    // Aplicar zoom digital (crop) se necessário
    const zoomLevel = cameraConfig.ptzStatus.zoomLevel;
    if (zoomLevel > 0 && cameraConfig.ptzStatus.zoomDigital) {
      const cropFactor = Math.min(zoomLevel * 0.15, 0.6); // Máximo 60% de crop
      const width = metadata.width;
      const height = metadata.height;
      
      const cropWidth = Math.floor(width * (1 - cropFactor));
      const cropHeight = Math.floor(height * (1 - cropFactor));
      const left = Math.floor((width - cropWidth) / 2);
      const top = Math.floor((height - cropHeight) / 2);
      
      processedImage = processedImage.extract({
        left: left,
        top: top,
        width: cropWidth,
        height: cropHeight
      });
      
      console.log(`Zoom digital aplicado: ${zoomLevel}, crop: ${cropWidth}x${cropHeight}`);
    }

    // Redimensionar para otimizar e converter para JPEG
    const finalImage = await processedImage
      .resize(800, 600, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 90, progressive: true })
      .toBuffer();

    return finalImage;

  } catch (error) {
    console.error('Erro ao capturar frame:', error.message);
    throw error;
  }
}

// ============================================
// PTZ / ZOOM CONTROLS
// ============================================

// Zoom para câmeras com PTZ real (Dahua, Hikvision, Foscam)
async function hardwareZoom(direction) {
  const action = direction === 'in' ? 'ZoomTele' : 'ZoomWide';
  
  // Endpoints por fabricante
  const endpoints = {
    dahua: {
      start: `http://${cameraConfig.ip}/cgi-bin/ptz.cgi?action=start&channel=0&code=${action}&arg1=0&arg2=0&arg3=0`,
      stop: `http://${cameraConfig.ip}/cgi-bin/ptz.cgi?action=stop&channel=0&code=${action}&arg1=0&arg2=0&arg3=0`
    },
    hikvision: {
      url: `http://${cameraConfig.ip}/ISAPI/PTZCtrl/channels/1/continuous`,
      body: `<?xml version="1.0" encoding="UTF-8"?><PTZData><pan>0</pan><tilt>0</tilt><zoom>${direction === 'in' ? '50' : '-50'}</zoom></PTZData>`
    },
    foscam: {
      command: direction === 'in' ? 'zoomIn' : 'zoomOut',
      stop: 'zoomStop'
    }
  };

  try {
    if (cameraConfig.cameraType === 'dahua') {
      await axios.get(endpoints.dahua.start, getAuthConfig());
      setTimeout(async () => {
        try { await axios.get(endpoints.dahua.stop, getAuthConfig()); } catch (e) {}
      }, 500);
      return true;
    }
    
    if (cameraConfig.cameraType === 'hikvision') {
      await axios.put(endpoints.hikvision.url, endpoints.hikvision.body, {
        ...getAuthConfig(),
        headers: { 'Content-Type': 'application/xml' }
      });
      setTimeout(async () => {
        try {
          await axios.put(endpoints.hikvision.url, 
            '<?xml version="1.0" encoding="UTF-8"?><PTZData><pan>0</pan><tilt>0</tilt><zoom>0</zoom></PTZData>',
            { ...getAuthConfig(), headers: { 'Content-Type': 'application/xml' } }
          );
        } catch (e) {}
      }, 500);
      return true;
    }
    
    if (cameraConfig.cameraType === 'foscam') {
      const url = `http://${cameraConfig.ip}/cgi-bin/CGIProxy.fcgi?cmd=${endpoints.foscam.command}&usr=${cameraConfig.username}&pwd=${cameraConfig.password}`;
      await axios.get(url, { timeout: 5000 });
      setTimeout(async () => {
        try {
          await axios.get(`http://${cameraConfig.ip}/cgi-bin/CGIProxy.fcgi?cmd=${endpoints.foscam.stop}&usr=${cameraConfig.username}&pwd=${cameraConfig.password}`, 
            { timeout: 5000 });
        } catch (e) {}
      }, 500);
      return true;
    }

    return false;
  } catch (error) {
    console.error(`Erro ${cameraConfig.cameraType} zoom:`, error.message);
    return false;
  }
}

// Zoom Digital (para IP Webcam e câmeras sem PTZ)
async function digitalZoom(direction) {
  // Zoom digital é aplicado via crop na imagem durante a captura
  const currentLevel = cameraConfig.ptzStatus.zoomLevel;
  
  if (direction === 'in') {
    if (currentLevel < 5) {
      cameraConfig.ptzStatus.zoomLevel += 1;
    }
  } else {
    if (currentLevel > 0) {
      cameraConfig.ptzStatus.zoomLevel -= 1;
    }
  }
  
  console.log(`Zoom digital: ${direction}, nível: ${cameraConfig.ptzStatus.zoomLevel}`);
  return true;
}

// Função principal de zoom
async function executeZoom(direction) {
  if (!cameraConfig.ip) {
    throw new Error('IP da câmera não configurado');
  }

  // Detectar tipo se ainda não definido
  if (cameraConfig.cameraType === 'auto') {
    cameraConfig.cameraType = await detectCameraType() || 'generic';
  }

  cameraConfig.ptzStatus.isZooming = true;
  cameraConfig.ptzStatus.lastCommand = direction;

  let result = false;

  // IP Webcam usa zoom digital
  if (cameraConfig.cameraType === 'ipwebcam') {
    cameraConfig.ptzStatus.zoomDigital = true;
    result = await digitalZoom(direction);
  } else {
    // Tentar zoom de hardware primeiro
    cameraConfig.ptzStatus.zoomDigital = false;
    result = await hardwareZoom(direction);
    
    // Se falhar, usar zoom digital como fallback
    if (!result) {
      console.log('Zoom de hardware falhou, usando zoom digital');
      cameraConfig.ptzStatus.zoomDigital = true;
      result = await digitalZoom(direction);
    }
  }

  cameraConfig.ptzStatus.isZooming = false;
  return result;
}

// ============================================
// GPT ANALYSIS
// ============================================

async function analyzeImageWithGPT(imageBuffer) {
  try {
    if (!OPENAI_API_KEY) {
      throw new Error('OpenAI API Key não configurada');
    }

    const base64Image = imageBuffer.toString('base64');
    const dataUrl = `data:image/jpeg;base64,${base64Image}`;

    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `Você é um assistente especializado em detectar e responder questões técnicas de múltipla escolha.

INSTRUÇÕES:
1. Analise a imagem fornecida
2. Detecte se há uma questão técnica de múltipla escolha visível na tela
3. Se NÃO houver questão técnica, responda EXATAMENTE: "NOT_DETECTED"
4. Se houver questão técnica:
   - Identifique a pergunta
   - Identifique todas as alternativas (A, B, C, D, E)
   - Determine qual é a alternativa CORRETA
   - Responda APENAS com a letra da alternativa correta (A, B, C, D ou E)

IMPORTANTE:
- Responda SOMENTE com "NOT_DETECTED" ou a letra da alternativa (A, B, C, D, E)
- Não adicione explicações, apenas a resposta direta`
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Analise esta imagem e identifique se há uma questão técnica de múltipla escolha. Responda apenas com NOT_DETECTED ou a letra da alternativa correta.'
              },
              {
                type: 'image_url',
                image_url: {
                  url: dataUrl,
                  detail: 'high'
                }
              }
            ]
          }
        ],
        max_tokens: 10,
        temperature: 0.1
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );

    const result = response.data.choices[0].message.content.trim();
    console.log('Resposta da OpenAI:', result);
    
    return result;

  } catch (error) {
    console.error('Erro ao analisar imagem:', error.response?.data || error.message);
    throw error;
  }
}

// ============================================
// API ROUTES
// ============================================

// Capturar frame
app.post('/api/capture', async (req, res) => {
  try {
    if (cameraConfig.isProcessing) {
      return res.status(429).json({ error: 'Já está processando uma imagem' });
    }

    cameraConfig.isProcessing = true;
    
    const frame = await captureFrameFromCamera();
    cameraConfig.lastFrame = frame.toString('base64');
    cameraConfig.lastCaptureTime = Date.now();

    const analysisResult = await analyzeImageWithGPT(frame);
    
    cameraConfig.lastResult = {
      answer: analysisResult,
      isDetected: analysisResult !== 'NOT_DETECTED',
      timestamp: Date.now()
    };

    res.json({
      success: true,
      frame: cameraConfig.lastFrame,
      result: cameraConfig.lastResult
    });

  } catch (error) {
    console.error('Erro no capture:', error);
    res.status(500).json({ 
      error: error.message,
      success: false 
    });
  } finally {
    cameraConfig.isProcessing = false;
  }
});

// Último resultado
app.get('/api/last-result', (req, res) => {
  res.json({
    frame: cameraConfig.lastFrame,
    result: cameraConfig.lastResult,
    isProcessing: cameraConfig.isProcessing,
    captureTime: cameraConfig.lastCaptureTime,
    interval: cameraConfig.interval,
    ptzStatus: cameraConfig.ptzStatus
  });
});

// Configurar câmera
app.post('/api/config', async (req, res) => {
  const { ip, username, password, interval, cameraType } = req.body;
  
  if (ip) cameraConfig.ip = ip;
  if (username !== undefined) cameraConfig.username = username;
  if (password !== undefined) cameraConfig.password = password;
  if (interval) cameraConfig.interval = parseInt(interval) || DEFAULT_INTERVAL;
  if (cameraType) cameraConfig.cameraType = cameraType;

  // Detectar tipo automaticamente se não especificado
  if (cameraConfig.cameraType === 'auto' && cameraConfig.ip) {
    cameraConfig.cameraType = await detectCameraType() || 'generic';
  }

  // Resetar zoom ao mudar câmera
  if (cameraType) {
    cameraConfig.ptzStatus.zoomLevel = 0;
  }

  console.log('Configuração atualizada:', { 
    ip: cameraConfig.ip, 
    interval: cameraConfig.interval,
    cameraType: cameraConfig.cameraType,
    hasAuth: !!(cameraConfig.username && cameraConfig.password)
  });

  res.json({
    success: true,
    config: {
      ip: cameraConfig.ip,
      interval: cameraConfig.interval,
      cameraType: cameraConfig.cameraType,
      hasAuth: !!(cameraConfig.username && cameraConfig.password)
    }
  });
});

// Obter configuração
app.get('/api/config', (req, res) => {
  res.json({
    ip: cameraConfig.ip,
    interval: cameraConfig.interval,
    cameraType: cameraConfig.cameraType,
    hasAuth: !!(cameraConfig.username && cameraConfig.password),
    ptzStatus: cameraConfig.ptzStatus
  });
});

// ============================================
// PTZ ROUTES
// ============================================

// Zoom In
app.post('/api/ptz/zoom/in', async (req, res) => {
  try {
    if (!cameraConfig.ip) {
      return res.status(400).json({ error: 'IP da câmera não configurado' });
    }

    const result = await executeZoom('in');
    
    res.json({
      success: result,
      direction: 'in',
      zoomLevel: cameraConfig.ptzStatus.zoomLevel,
      zoomDigital: cameraConfig.ptzStatus.zoomDigital,
      message: result ? `Zoom in executado (nível ${cameraConfig.ptzStatus.zoomLevel})` : 'Falha ao executar zoom'
    });
  } catch (error) {
    console.error('Erro zoom in:', error.message);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Zoom Out
app.post('/api/ptz/zoom/out', async (req, res) => {
  try {
    if (!cameraConfig.ip) {
      return res.status(400).json({ error: 'IP da câmera não configurado' });
    }

    const result = await executeZoom('out');
    
    res.json({
      success: result,
      direction: 'out',
      zoomLevel: cameraConfig.ptzStatus.zoomLevel,
      zoomDigital: cameraConfig.ptzStatus.zoomDigital,
      message: result ? `Zoom out executado (nível ${cameraConfig.ptzStatus.zoomLevel})` : 'Falha ao executar zoom'
    });
  } catch (error) {
    console.error('Erro zoom out:', error.message);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Status PTZ
app.get('/api/ptz/status', (req, res) => {
  res.json({
    zoomLevel: cameraConfig.ptzStatus.zoomLevel,
    isZooming: cameraConfig.ptzStatus.isZooming,
    lastCommand: cameraConfig.ptzStatus.lastCommand,
    zoomDigital: cameraConfig.ptzStatus.zoomDigital,
    cameraType: cameraConfig.cameraType
  });
});

// Reset zoom
app.post('/api/ptz/zoom/reset', (req, res) => {
  cameraConfig.ptzStatus.zoomLevel = 0;
  res.json({
    success: true,
    zoomLevel: 0,
    message: 'Zoom resetado'
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    camera: !!cameraConfig.ip,
    ptz: cameraConfig.ptzStatus.zoomDigital ? 'digital' : 'hardware'
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║           Camera QA App - Servidor Iniciado                ║
╠════════════════════════════════════════════════════════════╣
║  Porta: ${PORT}                                              ║
║  Ambiente: ${process.env.NODE_ENV || 'development'}                          ║
║  OpenAI API: ${OPENAI_API_KEY ? 'Configurada ✓' : 'NÃO CONFIGURADA ✗'}              ║
║  PTZ: Digital + Hardware ✓                                 ║
║  IP Webcam: Suportado ✓                                    ║
╚════════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
