// =============================================
// BACKEND NODE.JS - E-CAFÉ (MODULARIZADO)
// =============================================

// Importar bibliotecas
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// Importar rotas modulares
const configurarRotasPreferencias = require('./preferenciasRoutes');
const configurarRotasPedidos = require('./pedidosRoutes');
const configurarRotasUsuarios = require('./usuariosRoutes');
const configurarRotasAuth = require('./authRoutes');
const configurarRotasCardapio = require('./cardapioRoutes');

// Criar aplicação Express
const app = express();
const PORT = 3000;

// =============================================
// CONFIGURAÇÕES
// =============================================

// Permitir requisições de outros domínios (CORS)
app.use(cors());

// Permitir JSON no corpo das requisições
app.use(express.json());

// Servir arquivos estáticos (seu front-end)
app.use(express.static(path.join(__dirname, '../public')));

// Servir arquivos estáticos adicionais (CSS, JS, páginas)
app.use('/css', express.static(path.join(__dirname, '../public/css')));
app.use('/js', express.static(path.join(__dirname, '../public/js')));
app.use('/pages', express.static(path.join(__dirname, '../public/pages')));

// =============================================
// BANCO DE DADOS SQLite - CORRIGIDO
// =============================================

// Verificar e criar estrutura de pastas
const dbDir = path.join(__dirname, '../db');
const dbPath = path.join(dbDir, 'ecafe.db');

console.log('📁 Verificando estrutura de pastas...');
console.log('📍 Diretório do banco:', dbDir);
console.log('🗃️ Caminho do arquivo:', dbPath);

// Criar pasta db se não existir
if (!fs.existsSync(dbDir)) {
    console.log('📂 Criando pasta db...');
    fs.mkdirSync(dbDir, { recursive: true });
    console.log('✅ Pasta db criada com sucesso!');
}

let db;

// Função para conectar ao banco
function conectarBanco() {
    db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
            console.error('❌ Erro ao conectar com o banco:', err.message);
            console.log('🔄 Tentando criar o banco de dados...');
            criarBancoNovo();
            return;
        } else {
            console.log('✅ Conectado ao banco SQLite!');
            console.log('📊 Verificando tabelas...');
            verificarEstruturaBanco();
        }
    });
}

// Função para criar um novo banco se houver erro
function criarBancoNovo() {
    // Fechar conexão existente se houver
    if (db) {
        db.close();
    }
    
    // Tentar criar um novo arquivo de banco
    db = new sqlite3.Database(dbPath, (err) => {
        if (err) {
            console.error('❌ Erro crítico - Não foi possível criar o banco:', err.message);
            console.log('💡 Soluções:');
            console.log('   1. Verifique as permissões da pasta');
            console.log('   2. Execute o terminal como Administrador');
            console.log('   3. Tente manualmente: sqlite3 db/ecafe.db ".exit"');
            return;
        } else {
            console.log('✅ Novo banco criado com sucesso!');
            criarTabelas();
        }
    });
}

// Função para verificar a estrutura do banco
function verificarEstruturaBanco() {
    db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='usuarios'", (err, row) => {
        if (err) {
            console.error('❌ Erro ao verificar tabelas:', err);
            return;
        }
        
        if (!row) {
            console.log('📋 Criando tabelas...');
            criarTabelas();
        } else {
            console.log('✅ Tabelas já existem no banco');
            // Verificar se há dados
            db.get("SELECT COUNT(*) as count FROM usuarios", (err, userRow) => {
                if (err) {
                    console.error('❌ Erro ao verificar usuários:', err);
                    return;
                }
                console.log(`👤 Total de usuários no banco: ${userRow.count}`);
            });
            
            db.get("SELECT COUNT(*) as count FROM produtos", (err, prodRow) => {
                if (err) {
                    console.error('❌ Erro ao verificar produtos:', err);
                    return;
                }
                console.log(`☕ Total de produtos no banco: ${prodRow.count}`);
                
                if (prodRow.count === 0) {
                    console.log('📝 Inserindo dados iniciais...');
                    inserirDadosIniciais();
                }
            });
        }
    });
}

// Conectar ao banco
conectarBanco();

// Criar tabelas no banco
function criarTabelas() {
    console.log('🏗️ Criando estrutura do banco...');

    // Tabela de usuários
    const sqlUsuarios = `
        CREATE TABLE IF NOT EXISTS usuarios (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            senha TEXT NOT NULL,
            telefone TEXT,
            endereco TEXT,
            data_nascimento TEXT,
            data_criacao DATETIME DEFAULT CURRENT_TIMESTAMP,
            ativo INTEGER DEFAULT 1
        )
    `;

    // Tabela de produtos
    const sqlProdutos = `
        CREATE TABLE IF NOT EXISTS produtos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            descricao TEXT,
            preco REAL NOT NULL,
            categoria TEXT NOT NULL,
            imagem_url TEXT,
            disponivel INTEGER DEFAULT 1,
            novo INTEGER DEFAULT 0,
            data_criacao DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `;

    // Tabela de pedidos
    const sqlPedidos = `
        CREATE TABLE IF NOT EXISTS pedidos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            usuario_id INTEGER NOT NULL,
            status TEXT DEFAULT 'pendente',
            total REAL NOT NULL,
            endereco_entrega TEXT NOT NULL,
            forma_pagamento TEXT NOT NULL,
            observacoes TEXT,
            data_pedido DATETIME DEFAULT CURRENT_TIMESTAMP,
            data_entrega DATETIME,
            FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
        )
    `;

    // Tabela de itens do pedido
    const sqlItensPedido = `
        CREATE TABLE IF NOT EXISTS itens_pedido (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pedido_id INTEGER NOT NULL,
            produto_id INTEGER NOT NULL,
            quantidade INTEGER NOT NULL,
            preco_unitario REAL NOT NULL,
            FOREIGN KEY (pedido_id) REFERENCES pedidos (id),
            FOREIGN KEY (produto_id) REFERENCES produtos (id)
        )
    `;

    // Tabela de preferências do usuário
    const sqlPreferencias = `
        CREATE TABLE IF NOT EXISTS preferencias (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            usuario_id INTEGER NOT NULL,
            tipo TEXT NOT NULL,
            valor TEXT NOT NULL,
            FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
        )
    `;

    // Executar criação de tabelas em sequência
    db.run(sqlUsuarios, (err) => {
        if (err) {
            console.error('❌ Erro ao criar tabela usuarios:', err);
        } else {
            console.log('✅ Tabela "usuarios" criada/verificada.');
        }
    });

    db.run(sqlProdutos, (err) => {
        if (err) {
            console.error('❌ Erro ao criar tabela produtos:', err);
        } else {
            console.log('✅ Tabela "produtos" criada/verificada.');
            inserirDadosIniciais();
        }
    });

    db.run(sqlPedidos, (err) => {
        if (err) {
            console.error('❌ Erro ao criar tabela pedidos:', err);
        } else {
            console.log('✅ Tabela "pedidos" criada/verificada.');
        }
    });

    db.run(sqlItensPedido, (err) => {
        if (err) {
            console.error('❌ Erro ao criar tabela itens_pedido:', err);
        } else {
            console.log('✅ Tabela "itens_pedido" criada/verificada.');
        }
    });

    db.run(sqlPreferencias, (err) => {
        if (err) {
            console.error('❌ Erro ao criar tabela preferencias:', err);
        } else {
            console.log('✅ Tabela "preferencias" criada/verificada.');
        }
    });
}

// Inserir dados iniciais
function inserirDadosIniciais() {
    console.log('📝 Verificando dados iniciais...');
    
    // Verificar se já existem produtos
    db.get("SELECT COUNT(*) as count FROM produtos", (err, row) => {
        if (err) {
            console.error('❌ Erro ao verificar dados:', err);
            return;
        }

        // Se não houver produtos, inserir dados de exemplo
        if (row.count === 0) {
            console.log('📦 Inserindo produtos iniciais...');
            
            const produtos = [
                ['Café Expresso', 'Café forte e encorpado, servido na xícara tradicional', 5.90, 'cafes', 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e', 0],
                ['Cappuccino', 'Café espresso com leite vaporizado e uma camada de espuma', 8.90, 'cafes', 'https://images.unsplash.com/photo-1568649929103-28ffbad9a11f', 0],
                ['Latte Macchiato', 'Leite com café espresso em camadas distintas', 10.90, 'cafes', 'https://images.unsplash.com/photo-1561047029-3000c68339ca', 1],
                ['Mocha', 'Café com chocolate e leite vaporizado', 12.90, 'cafes', 'https://images.unsplash.com/photo-1578662996442-48f60103fc96', 1],
                ['Bolo de Chocolate', 'Fatia de bolo de chocolate belga', 7.90, 'bolos', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587', 0],
                ['Bolo de Cenoura', 'Bolo de cenoura com cobertura de chocolate', 6.90, 'bolos', 'https://images.unsplash.com/photo-1596223575327-99a5be4eafb1', 0],
                ['Croissant', 'Croissant folhado tradicional francês', 6.50, 'salgados', 'https://images.unsplash.com/photo-1555507036-ab794f24d8c5', 0],
                ['Empada de Frango', 'Empada caseira com recheio de frango', 5.50, 'salgados', 'https://images.unsplash.com/photo-1563379091339-03246963d96f', 0],
                ['Suco de Laranja', 'Suco natural de laranja espremido na hora', 8.90, 'sucos', 'https://images.unsplash.com/photo-1613478223719-2ab802602423', 0],
                ['Suco Verde', 'Suco detox com couve, maçã e gengibre', 10.90, 'sucos', 'https://images.unsplash.com/photo-1621506289937-a8e4df240d0b', 1],
                ['Chá Verde', 'Chá verde tradicional servido quente', 7.50, 'chas', 'https://images.unsplash.com/photo-1556679343-c7306c1976bc', 0],
                ['Chá de Camomila', 'Chá relaxante de camomila com mel', 8.50, 'chas', 'https://images.unsplash.com/photo-1597481499750-3e11b3e9d383', 0]
            ];

            // Preparar comando SQL para inserir
            const stmt = db.prepare(`
                INSERT INTO produtos (nome, descricao, preco, categoria, imagem_url, novo)
                VALUES (?, ?, ?, ?, ?, ?)
            `);

            // Inserir cada produto
            let produtosInseridos = 0;
            produtos.forEach(produto => {
                stmt.run(produto, (err) => {
                    if (err) {
                        console.error('❌ Erro ao inserir produto:', err);
                    } else {
                        produtosInseridos++;
                    }
                    
                    if (produtosInseridos === produtos.length) {
                        stmt.finalize();
                        console.log(`✅ ${produtosInseridos} produtos inseridos com sucesso!`);
                    }
                });
            });
        } else {
            console.log('✅ Banco já contém dados de produtos.');
        }
    });
}

// =============================================
// SISTEMA DE SESSÃO SIMPLES
// =============================================

// Armazenamento simples de sessões em memória (para desenvolvimento)
const sessoes = new Map();

// Middleware para verificar sessão
const verificarSessao = (req, res, next) => {
    const sessionId = req.headers['session-id'];
    
    if (!sessionId || !sessoes.has(sessionId)) {
        return res.status(401).json({ error: 'Não autenticado' });
    }
    
    req.usuario = sessoes.get(sessionId);
    next();
};

// =============================================
// CONFIGURAR ROTAS MODULARES
// =============================================

// Configurar e usar rotas de autenticação
const authRouter = configurarRotasAuth(db, sessoes);
app.use('/api', authRouter);

// Configurar e usar rotas de usuários (protegidas)
const usuariosRouter = configurarRotasUsuarios(db, verificarSessao);
app.use('/api', usuariosRouter);

// Configurar e usar rotas de preferências (protegidas)
const preferenciasRouter = configurarRotasPreferencias(db, verificarSessao);
app.use('/api', preferenciasRouter);

// Configurar e usar rotas de pedidos (protegidas)
const pedidosRouter = configurarRotasPedidos(db, verificarSessao);
app.use('/api', pedidosRouter);

// Configurar e usar rotas do cardápio (públicas)
const cardapioRouter = configurarRotasCardapio(db);
app.use('/api', cardapioRouter);

// =============================================
// ROTAS PARA PÁGINAS HTML
// =============================================

// ROTA: Página de cadastro
app.get('/cadastro', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/pages/cadastro.html'));
});

// ROTA: Página de login
app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/pages/login.html'));
});

// ROTA: Página do cardápio
app.get('/cardapio', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/pages/cardapio.html'));
});

// ROTA: Página da conta
app.get('/conta', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/pages/conta.html'));
});

// ROTA: Página de pedidos
app.get('/pedidos', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/pages/pedidos.html'));
});

// =============================================
// ROTAS UTILITÁRIAS
// =============================================

// ROTA: Teste da API
app.get('/api/teste', (req, res) => {
    res.json({
        status: 'success',
        message: '✅ Backend Node.js do E-Café funcionando!',
        timestamp: new Date().toISOString(),
        endpoints: [
            'POST /api/usuarios/cadastro',
            'POST /api/usuarios/login',
            'GET /api/usuarios/perfil',
            'PUT /api/usuarios/perfil',
            'PUT /api/usuarios/senha',
            'GET /api/produtos',
            'GET /api/produtos/:id',
            'GET /api/produtos/categoria/:categoria',
            'GET /api/categorias',
            'GET /api/produtos-novos',
            'GET /api/preferencias',
            'POST /api/preferencias',
            'DELETE /api/preferencias',
            'GET /api/pedidos',
            'POST /api/pedidos',
            'GET /api/status-banco',
            'GET /api/usuarios/debug (apenas desenvolvimento)'
        ]
    });
});

// ROTA: Verificar status do banco
app.get('/api/status-banco', (req, res) => {
    db.get("SELECT COUNT(*) as total_usuarios FROM usuarios", (err, usuariosRow) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao verificar usuários' });
        }
        
        db.get("SELECT COUNT(*) as total_produtos FROM produtos", (err, produtosRow) => {
            if (err) {
                return res.status(500).json({ error: 'Erro ao verificar produtos' });
            }

            db.get("SELECT COUNT(*) as total_preferencias FROM preferencias", (err, preferenciasRow) => {
                if (err) {
                    console.error('❌ Erro ao verificar preferências:', err);
                }
            
                res.json({
                    banco: 'Conectado',
                    caminho_banco: dbPath,
                    total_usuarios: usuariosRow.total_usuarios,
                    total_produtos: produtosRow.total_produtos,
                    total_preferencias: preferenciasRow ? preferenciasRow.total_preferencias : 0,
                    sessoes_ativas: sessoes.size,
                    rotas_modulares: [
                        'authRoutes.js',
                        'usuariosRoutes.js', 
                        'preferenciasRoutes.js',
                        'pedidosRoutes.js',
                        'cardapioRoutes.js'
                    ]
                });
            });
        });
    });
});

// ROTA: Servir página inicial
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// =============================================
// INICIAR SERVIDOR
// =============================================

app.listen(PORT, () => {
    console.log('\n' + '='.repeat(60));
    console.log('🚀 BACKEND NODE.JS DO E-CAFÉ INICIADO!');
    console.log('='.repeat(60));
    console.log('📍 Servidor rodando na porta: ' + PORT);
    console.log('🌐 URLs para testar:');
    console.log('   • Front-end:        http://localhost:' + PORT);
    console.log('   • Cadastro:         http://localhost:' + PORT + '/cadastro');
    console.log('   • Login:            http://localhost:' + PORT + '/login');
    console.log('   • Cardápio:         http://localhost:' + PORT + '/cardapio');
    console.log('   • Minha Conta:      http://localhost:' + PORT + '/conta');
    console.log('   • API Teste:        http://localhost:' + PORT + '/api/teste');
    console.log('   • Status BD:        http://localhost:' + PORT + '/api/status-banco');
    console.log('   • API Produtos:     http://localhost:' + PORT + '/api/produtos');
    console.log('   • API Categorias:   http://localhost:' + PORT + '/api/categorias');
    console.log('='.repeat(60));
    console.log('📊 Banco de Dados:');
    console.log('   • Caminho: ' + dbPath);
    console.log('   • Tabelas: usuarios, produtos, pedidos, itens_pedido, preferencias');
    console.log('='.repeat(60));
    console.log('🔄 Rotas Modulares:');
    console.log('   • Auth:        /api/usuarios/cadastro, /api/usuarios/login, /api/usuarios/logout');
    console.log('   • Usuários:    /api/usuarios/perfil, /api/usuarios/senha');
    console.log('   • Preferências:/api/preferencias');
    console.log('   • Pedidos:     /api/pedidos');
    console.log('   • Cardápio:    /api/produtos, /api/categorias, /api/produtos-novos');
    console.log('='.repeat(60));
    console.log('🔐 Sistema de sessão ativo');
    console.log('⏹️  Pressione Ctrl + C para parar o servidor');
    console.log('='.repeat(60) + '\n');
});

// Tratamento de erros não capturados
process.on('uncaughtException', (err) => {
    console.error('❌ Erro não capturado:', err);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Promise rejeitada não tratada:', reason);
});