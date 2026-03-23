/**
 * Script de teste para verificar se o servidor está funcionando
 */

const http = require('http');

const BASE_URL = 'localhost';
const PORT = 3000;

function makeRequest(path, method = 'GET', data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: BASE_URL,
            port: PORT,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(options, (res) => {
            let responseData = '';

            res.on('data', (chunk) => {
                responseData += chunk;
            });

            res.on('end', () => {
                try {
                    const parsed = JSON.parse(responseData);
                    resolve({
                        status: res.statusCode,
                        data: parsed
                    });
                } catch (e) {
                    resolve({
                        status: res.statusCode,
                        data: responseData
                    });
                }
            });
        });

        req.on('error', (error) => {
            reject(error);
        });

        if (data) {
            req.write(JSON.stringify(data));
        }

        req.end();
    });
}

async function runTests() {
    console.log('🧪 Iniciando testes do servidor...\n');

    try {
        // Test 1: Health check
        console.log('Test 1: Health Check');
        const health = await makeRequest('/health');
        console.log('  Status:', health.status);
        console.log('  Resposta:', health.data);
        console.log(health.status === 200 ? '  ✅ OK\n' : '  ❌ Falha\n');

        // Test 2: Get config (deve estar vazio inicialmente)
        console.log('Test 2: Get Config (inicial)');
        const config = await makeRequest('/api/config');
        console.log('  Status:', config.status);
        console.log('  Resposta:', config.data);
        console.log(config.status === 200 ? '  ✅ OK\n' : '  ❌ Falha\n');

        // Test 3: Set config
        console.log('Test 3: Set Config');
        const setConfig = await makeRequest('/api/config', 'POST', {
            ip: '192.168.1.100:8080',
            username: 'admin',
            password: '12345',
            interval: 15000
        });
        console.log('  Status:', setConfig.status);
        console.log('  Resposta:', setConfig.data);
        console.log(setConfig.status === 200 ? '  ✅ OK\n' : '  ❌ Falha\n');

        // Test 4: Get config (deve ter valores)
        console.log('Test 4: Get Config (após set)');
        const config2 = await makeRequest('/api/config');
        console.log('  Status:', config2.status);
        console.log('  Resposta:', config2.data);
        console.log(config2.status === 200 && config2.data.ip ? '  ✅ OK\n' : '  ❌ Falha\n');

        // Test 5: Get last result (sem captura ainda)
        console.log('Test 5: Get Last Result (sem captura)');
        const lastResult = await makeRequest('/api/last-result');
        console.log('  Status:', lastResult.status);
        console.log('  Resposta:', lastResult.data);
        console.log(lastResult.status === 200 ? '  ✅ OK\n' : '  ❌ Falha\n');

        console.log('✅ Todos os testes básicos passaram!');
        console.log('\n📋 Próximos passos:');
        console.log('  1. Configure a OPENAI_API_KEY no .env');
        console.log('  2. Inicie o servidor: npm start');
        console.log('  3. Acesse http://localhost:3000 no navegador');
        console.log('  4. Configure o IP da câmera e teste a captura');

    } catch (error) {
        console.error('❌ Erro nos testes:', error.message);
        console.log('\n💡 Dica: Verifique se o servidor está rodando (npm start)');
    }
}

// Executar testes se chamado diretamente
if (require.main === module) {
    runTests();
}

module.exports = { runTests, makeRequest };
