/**
 * Camera QA - Frontend Application
 * Com controles PTZ (Zoom)
 * Otimizado para Kindle e navegadores limitados
 */

(function() {
    'use strict';

    // ============================================
    // Configurações e Estado
    // ============================================
    var CONFIG = {
        storageKey: 'cameraQA_config',
        defaultInterval: 10,
        minInterval: 5,
        apiBaseUrl: '' // Mesma origem
    };

    var state = {
        cameraIp: '',
        username: '',
        password: '',
        cameraType: 'auto',
        interval: CONFIG.defaultInterval,
        timer: null,
        countdown: 0,
        isProcessing: false,
        autoCaptureEnabled: false,
        zoomLevel: 0,
        zoomDigital: true,
        isZooming: false
    };

    // ============================================
    // Elementos DOM
    // ============================================
    var elements = {};

    function cacheElements() {
        // Config
        elements.cameraIp = document.getElementById('cameraIp');
        elements.cameraUser = document.getElementById('cameraUser');
        elements.cameraPass = document.getElementById('cameraPass');
        elements.cameraType = document.getElementById('cameraType');
        elements.captureInterval = document.getElementById('captureInterval');
        elements.saveConfig = document.getElementById('saveConfig');
        elements.configSection = document.getElementById('configSection');
        
        // Main Display
        elements.mainDisplay = document.getElementById('mainDisplay');
        elements.status = document.getElementById('status');
        elements.timerValue = document.getElementById('timerValue');
        elements.progressFill = document.getElementById('progressFill');
        elements.frameContainer = document.getElementById('frameContainer');
        elements.resultDisplay = document.getElementById('resultDisplay');
        elements.manualCapture = document.getElementById('manualCapture');
        elements.toggleConfig = document.getElementById('toggleConfig');
        
        // PTZ Controls
        elements.zoomIn = document.getElementById('zoomIn');
        elements.zoomOut = document.getElementById('zoomOut');
        elements.zoomValue = document.getElementById('zoomValue');
        elements.zoomType = document.getElementById('zoomType');
        elements.ptzStatus = document.getElementById('ptzStatus');
    }

    // ============================================
    // Utilitários
    // ============================================
    function getElement(id) {
        return document.getElementById(id);
    }

    function setText(element, text) {
        if (element) {
            element.textContent = text;
        }
    }

    function addClass(element, className) {
        if (element && element.classList) {
            element.classList.add(className);
        }
    }

    function removeClass(element, className) {
        if (element && element.classList) {
            element.classList.remove(className);
        }
    }

    function showElement(element) {
        if (element) {
            element.style.display = '';
        }
    }

    function hideElement(element) {
        if (element) {
            element.style.display = 'none';
        }
    }

    // ============================================
    // LocalStorage
    // ============================================
    function saveToStorage() {
        try {
            var data = {
                cameraIp: state.cameraIp,
                username: state.username,
                password: state.password,
                cameraType: state.cameraType,
                interval: state.interval
            };
            localStorage.setItem(CONFIG.storageKey, JSON.stringify(data));
            console.log('Configuração salva no localStorage');
        } catch (e) {
            console.error('Erro ao salvar no localStorage:', e);
        }
    }

    function loadFromStorage() {
        try {
            var data = localStorage.getItem(CONFIG.storageKey);
            if (data) {
                var parsed = JSON.parse(data);
                state.cameraIp = parsed.cameraIp || '';
                state.username = parsed.username || '';
                state.password = parsed.password || '';
                state.cameraType = parsed.cameraType || 'auto';
                state.interval = parsed.interval || CONFIG.defaultInterval;
                
                // Preencher formulário
                if (elements.cameraIp) elements.cameraIp.value = state.cameraIp;
                if (elements.cameraUser) elements.cameraUser.value = state.username;
                if (elements.cameraPass) elements.cameraPass.value = state.password;
                if (elements.cameraType) elements.cameraType.value = state.cameraType;
                if (elements.captureInterval) elements.captureInterval.value = state.interval;
                
                console.log('Configuração carregada do localStorage');
                return true;
            }
        } catch (e) {
            console.error('Erro ao carregar do localStorage:', e);
        }
        return false;
    }

    // ============================================
    // API Calls
    // ============================================
    function apiRequest(method, endpoint, data, callback) {
        var xhr = new XMLHttpRequest();
        var url = CONFIG.apiBaseUrl + endpoint;
        
        xhr.open(method, url, true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        
        xhr.onreadystatechange = function() {
            if (xhr.readyState === 4) {
                var response = null;
                var error = null;
                
                try {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        response = JSON.parse(xhr.responseText);
                    } else {
                        error = 'HTTP ' + xhr.status + ': ' + xhr.statusText;
                        try {
                            var errData = JSON.parse(xhr.responseText);
                            if (errData.error) error = errData.error;
                        } catch (e) {}
                    }
                } catch (e) {
                    error = 'Erro ao processar resposta: ' + e.message;
                }
                
                callback(error, response);
            }
        };
        
        xhr.onerror = function() {
            callback('Erro de conexão. Verifique se o servidor está rodando.', null);
        };
        
        xhr.timeout = 35000;
        
        if (data) {
            xhr.send(JSON.stringify(data));
        } else {
            xhr.send();
        }
    }

    function sendConfigToServer(callback) {
        var config = {
            ip: state.cameraIp,
            username: state.username,
            password: state.password,
            cameraType: state.cameraType,
            interval: state.interval * 1000
        };
        
        apiRequest('POST', '/api/config', config, callback);
    }

    function captureFrame(callback) {
        apiRequest('POST', '/api/capture', null, callback);
    }

    function getLastResult(callback) {
        apiRequest('GET', '/api/last-result', null, callback);
    }

    // ============================================
    // PTZ / ZOOM Functions
    // ============================================
    function zoom(direction, callback) {
        if (state.isZooming) {
            console.log('Zoom já em execução, ignorando');
            return;
        }

        state.isZooming = true;
        updatePtzStatus(direction === 'in' ? 'Dando zoom in...' : 'Dando zoom out...', true);
        
        // Desabilitar botões durante zoom
        if (elements.zoomIn) elements.zoomIn.disabled = true;
        if (elements.zoomOut) elements.zoomOut.disabled = true;

        apiRequest('POST', '/api/ptz/zoom/' + direction, null, function(error, response) {
            state.isZooming = false;
            
            // Reabilitar botões
            if (elements.zoomIn) elements.zoomIn.disabled = false;
            if (elements.zoomOut) elements.zoomOut.disabled = false;
            
            if (error) {
                console.error('Erro no zoom:', error);
                updatePtzStatus('Erro: ' + error, false, true);
            } else if (response) {
                state.zoomLevel = response.zoomLevel || 0;
                state.zoomDigital = response.zoomDigital || false;
                updateZoomDisplay();
                updatePtzStatus('Zoom ' + direction + ' concluído', false);
                
                // Após zoom, capturar novo frame automaticamente após 1 segundo
                setTimeout(function() {
                    performManualCapture();
                }, 1000);
            }
            
            if (callback) callback(error, response);
        });
    }

    function updateZoomDisplay() {
        if (elements.zoomValue) {
            setText(elements.zoomValue, state.zoomLevel);
        }
        if (elements.zoomType) {
            removeClass(elements.zoomType, 'digital');
            removeClass(elements.zoomType, 'hardware');
            if (state.zoomDigital) {
                addClass(elements.zoomType, 'digital');
            } else {
                addClass(elements.zoomType, 'hardware');
            }
        }
    }

    function updatePtzStatus(message, isActive, isError) {
        if (!elements.ptzStatus) return;
        
        setText(elements.ptzStatus, message);
        removeClass(elements.ptzStatus, 'active');
        removeClass(elements.ptzStatus, 'error');
        
        if (isActive) {
            addClass(elements.ptzStatus, 'active');
        } else if (isError) {
            addClass(elements.ptzStatus, 'error');
        }
    }

    function resetZoom() {
        apiRequest('POST', '/api/ptz/zoom/reset', null, function(error, response) {
            if (!error && response) {
                state.zoomLevel = 0;
                updateZoomDisplay();
                updatePtzStatus('Zoom resetado', false);
            }
        });
    }

    // ============================================
    // UI Updates
    // ============================================
    function updateStatus(message, type) {
        if (!elements.status) return;
        
        setText(elements.status, message);
        removeClass(elements.status, 'connected');
        removeClass(elements.status, 'error');
        
        if (type === 'connected') {
            addClass(elements.status, 'connected');
        } else if (type === 'error') {
            addClass(elements.status, 'error');
        }
    }

    function updateTimerDisplay() {
        if (!elements.timerValue || !elements.progressFill) return;
        
        var seconds = Math.ceil(state.countdown / 1000);
        setText(elements.timerValue, seconds + 's');
        
        var totalInterval = state.interval * 1000;
        var progress = ((totalInterval - state.countdown) / totalInterval) * 100;
        elements.progressFill.style.width = progress + '%';
    }

    function displayFrame(base64Image) {
        if (!elements.frameContainer) return;
        
        if (base64Image) {
            elements.frameContainer.innerHTML = '<img src="data:image/jpeg;base64,' + base64Image + '" alt="Frame capturado">';
        } else {
            elements.frameContainer.innerHTML = '<div class="no-frame">Nenhum frame capturado</div>';
        }
    }

    function displayResult(result) {
        if (!elements.resultDisplay) return;
        
        elements.resultDisplay.innerHTML = '';
        removeClass(elements.resultDisplay, 'waiting');
        removeClass(elements.resultDisplay, 'not-detected');
        removeClass(elements.resultDisplay, 'result-detected');
        
        if (!result) {
            addClass(elements.resultDisplay, 'waiting');
            elements.resultDisplay.innerHTML = '<div class="waiting">Aguardando...</div>';
            return;
        }
        
        if (result.isDetected) {
            addClass(elements.resultDisplay, 'result-detected');
            elements.resultDisplay.innerHTML = 
                '<div class="answer-letter">' + escapeHtml(result.answer) + '</div>' +
                '<div class="answer-label">Alternativa Correta</div>';
        } else {
            addClass(elements.resultDisplay, 'not-detected');
            elements.resultDisplay.innerHTML = '<div class="not-detected-text">NOT DETECTED</div>';
        }
    }

    function escapeHtml(text) {
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function showProcessing() {
        if (!elements.resultDisplay) return;
        
        elements.resultDisplay.innerHTML = '<div class="processing">Analisando imagem</div>';
        removeClass(elements.resultDisplay, 'waiting');
        removeClass(elements.resultDisplay, 'not-detected');
        removeClass(elements.resultDisplay, 'result-detected');
    }

    // ============================================
    // Timer e Auto-captura
    // ============================================
    function startTimer() {
        stopTimer();
        
        state.countdown = state.interval * 1000;
        updateTimerDisplay();
        
        var lastTick = Date.now();
        
        state.timer = setInterval(function() {
            var now = Date.now();
            var elapsed = now - lastTick;
            lastTick = now;
            
            state.countdown -= elapsed;
            
            if (state.countdown <= 0) {
                state.countdown = 0;
                updateTimerDisplay();
                stopTimer();
                performAutoCapture();
            } else {
                updateTimerDisplay();
            }
        }, 100);
    }

    function stopTimer() {
        if (state.timer) {
            clearInterval(state.timer);
            state.timer = null;
        }
    }

    function resetTimer() {
        if (state.autoCaptureEnabled) {
            startTimer();
        }
    }

    // ============================================
    // Captura
    // ============================================
    function performCapture(isAuto) {
        if (state.isProcessing) {
            console.log('Já está processando, ignorando solicitação');
            return;
        }
        
        state.isProcessing = true;
        
        if (elements.manualCapture) {
            elements.manualCapture.disabled = true;
        }
        
        showProcessing();
        
        captureFrame(function(error, response) {
            state.isProcessing = false;
            
            if (elements.manualCapture) {
                elements.manualCapture.disabled = false;
            }
            
            if (error) {
                console.error('Erro na captura:', error);
                updateStatus('Erro: ' + error, 'error');
                displayResult({ isDetected: false, answer: 'NOT_DETECTED' });
            } else if (response && response.success) {
                updateStatus('Conectado - Última captura: ' + new Date().toLocaleTimeString(), 'connected');
                displayFrame(response.frame);
                displayResult(response.result);
            }
            
            if (isAuto && state.autoCaptureEnabled) {
                resetTimer();
            }
        });
    }

    function performAutoCapture() {
        performCapture(true);
    }

    function performManualCapture() {
        stopTimer();
        performCapture(false);
        if (state.autoCaptureEnabled) {
            resetTimer();
        }
    }

    // ============================================
    // Configuração
    // ============================================
    function saveConfiguration() {
        state.cameraIp = elements.cameraIp ? elements.cameraIp.value.trim() : '';
        state.username = elements.cameraUser ? elements.cameraUser.value.trim() : '';
        state.password = elements.cameraPass ? elements.cameraPass.value : '';
        state.cameraType = elements.cameraType ? elements.cameraType.value : 'auto';
        state.interval = parseInt(elements.captureInterval ? elements.captureInterval.value : CONFIG.defaultInterval, 10);
        
        if (!state.cameraIp) {
            alert('Por favor, informe o IP da câmera');
            return;
        }
        
        if (isNaN(state.interval) || state.interval < CONFIG.minInterval) {
            state.interval = CONFIG.defaultInterval;
        }
        
        saveToStorage();
        
        updateStatus('Enviando configuração...', '');
        
        sendConfigToServer(function(error, response) {
            if (error) {
                updateStatus('Erro: ' + error, 'error');
            } else {
                updateStatus('Configurado - IP: ' + state.cameraIp, 'connected');
                state.autoCaptureEnabled = true;
                showElement(elements.mainDisplay);
                resetTimer();
            }
        });
    }

    function toggleConfigSection() {
        if (!elements.configSection) return;
        
        var isHidden = elements.configSection.style.display === 'none';
        if (isHidden) {
            showElement(elements.configSection);
        } else {
            hideElement(elements.configSection);
        }
    }

    // ============================================
    // Event Listeners
    // ============================================
    function attachEventListeners() {
        // Config
        if (elements.saveConfig) {
            elements.saveConfig.addEventListener('click', saveConfiguration);
        }
        
        if (elements.toggleConfig) {
            elements.toggleConfig.addEventListener('click', toggleConfigSection);
        }
        
        // Capture
        if (elements.manualCapture) {
            elements.manualCapture.addEventListener('click', performManualCapture);
        }
        
        // PTZ Controls
        if (elements.zoomIn) {
            elements.zoomIn.addEventListener('click', function() {
                zoom('in');
            });
        }
        
        if (elements.zoomOut) {
            elements.zoomOut.addEventListener('click', function() {
                zoom('out');
            });
        }
        
        // Enter key nos inputs
        var inputs = [elements.cameraIp, elements.cameraUser, elements.cameraPass, elements.captureInterval];
        inputs.forEach(function(input) {
            if (input) {
                input.addEventListener('keypress', function(e) {
                    if (e.key === 'Enter') {
                        saveConfiguration();
                    }
                });
            }
        });
    }

    // ============================================
    // Inicialização
    // ============================================
    function init() {
        console.log('Camera QA com PTZ - Inicializando...');
        
        cacheElements();
        
        var hasConfig = loadFromStorage();
        
        attachEventListeners();
        
        if (hasConfig && state.cameraIp) {
            showElement(elements.mainDisplay);
            updateStatus('Configuração carregada. Clique em "Capturar Agora" para iniciar.', '');
            updateZoomDisplay();
        } else {
            hideElement(elements.mainDisplay);
            updateStatus('Configure o IP da câmera para começar', '');
        }
        
        console.log('Camera QA com PTZ - Pronto');
    }

    // Iniciar quando DOM estiver pronto
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
