// authRoutes.js
const express = require('express');
const router = express.Router();

// Configurar rotas de autenticação
function configurarRotasAuth(db, sessoes) {
    
    // Funções de formatação de data (copiadas do server.js)
    function formatarDataParaBanco(dataBrasileira) {
        if (!dataBrasileira || dataBrasileira === '') {
            return null;
        }
        
        // Se já está no formato americano, retorna direto
        if (/^\d{4}-\d{2}-\d{2}$/.test(dataBrasileira)) {
            return dataBrasileira;
        }
        
        // Converte de DD/MM/YYYY para YYYY-MM-DD
        const partes = dataBrasileira.split('/');
        if (partes.length === 3) {
            const [dia, mes, ano] = partes;
            return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
        }
        
        // Se não conseguiu converter, retorna null
        console.warn('⚠️ Formato de data inválido:', dataBrasileira);
        return null;
    }

    function formatarDataParaFrontend(dataAmericana) {
        if (!dataAmericana || dataAmericana === '') {
            return null;
        }
        
        // Se já está no formato brasileiro, retorna direto
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(dataAmericana)) {
            return dataAmericana;
        }
        
        // Converte de YYYY-MM-DD para DD/MM/YYYY
        const partes = dataAmericana.split('-');
        if (partes.length === 3) {
            const [ano, mes, dia] = partes;
            return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${ano}`;
        }
        
        // Tenta converter de outros formatos
        try {
            const data = new Date(dataAmericana);
            if (!isNaN(data.getTime())) {
                const dia = String(data.getDate()).padStart(2, '0');
                const mes = String(data.getMonth() + 1).padStart(2, '0');
                const ano = data.getFullYear();
                return `${dia}/${mes}/${ano}`;
            }
        } catch (error) {
            console.warn('⚠️ Erro ao converter data:', error);
        }
        
        return null;
    }

    // ROTA: Cadastro de usuário
    router.post('/usuarios/cadastro', (req, res) => {
        const { nome, email, senha, telefone, data_nascimento } = req.body;

        console.log('📝 Tentativa de cadastro:', { nome, email, data_nascimento });

        // Validar dados obrigatórios
        if (!nome || !email || !senha) {
            return res.status(400).json({ error: 'Nome, email e senha são obrigatórios' });
        }

        // ✅ FORMATAR DATA PARA O BANCO
        const dataNascimentoFormatada = formatarDataParaBanco(data_nascimento);
        console.log('📅 Data de nascimento (formatada para banco):', dataNascimentoFormatada);

        // Verificar se usuário já existe
        db.get('SELECT id FROM usuarios WHERE email = ?', [email], (err, row) => {
            if (err) {
                console.error('❌ Erro no banco ao verificar email:', err);
                return res.status(500).json({ error: 'Erro interno do servidor' });
            }

            if (row) {
                console.log('❌ Email já cadastrado:', email);
                return res.status(409).json({ error: 'Email já cadastrado' });
            }

            // Inserir usuário
            db.run(
                `INSERT INTO usuarios (nome, email, senha, telefone, data_nascimento) 
                 VALUES (?, ?, ?, ?, ?)`,
                [nome, email, senha, telefone, dataNascimentoFormatada],
                function(err) {
                    if (err) {
                        console.error('❌ Erro ao inserir usuário:', err);
                        return res.status(500).json({ error: 'Erro ao criar usuário' });
                    }

                    console.log('✅ Usuário cadastrado com ID:', this.lastID);
                    
                    res.status(201).json({
                        message: 'Usuário criado com sucesso!',
                        usuario: {
                            id: this.lastID,
                            nome,
                            email,
                            telefone,
                            data_nascimento: data_nascimento // Mantém o formato original do frontend
                        }
                    });
                }
            );
        });
    });

    // ROTA: Login de usuário
    router.post('/usuarios/login', (req, res) => {
        const { email, senha } = req.body;

        console.log('🔐 Tentativa de login:', { email });

        if (!email || !senha) {
            return res.status(400).json({ error: 'Email e senha são obrigatórios' });
        }

        // Buscar usuário no banco de dados
        db.get('SELECT * FROM usuarios WHERE email = ? AND ativo = 1', [email], (err, usuario) => {
            if (err) {
                console.error('❌ Erro no banco ao buscar usuário:', err);
                return res.status(500).json({ error: 'Erro interno do servidor' });
            }

            console.log('👤 Resultado da busca:', usuario ? 'Usuário encontrado' : 'Usuário não encontrado');

            if (!usuario) {
                console.log('❌ Usuário não encontrado para email:', email);
                return res.status(401).json({ error: 'Email ou senha incorretos' });
            }

            // Verificar senha (sem criptografia)
            if (senha !== usuario.senha) {
                console.log('❌ Senha incorreta para usuário:', email);
                return res.status(401).json({ error: 'Email ou senha incorretos' });
            }

            // Criar sessão
            const sessionId = 'sessao_' + Date.now() + '_' + usuario.id;
            sessoes.set(sessionId, {
                id: usuario.id,
                email: usuario.email,
                nome: usuario.nome
            });

            console.log('✅ Login bem-sucedido para:', usuario.email);
            console.log('🔑 Session ID criado:', sessionId);

            // ✅ FORMATAR DATA PARA O FRONTEND
            const dataNascimentoFrontend = formatarDataParaFrontend(usuario.data_nascimento);
            console.log('📅 Data de nascimento (formatada para frontend):', dataNascimentoFrontend);

            res.json({
                message: 'Login realizado com sucesso!',
                usuario: {
                    id: usuario.id,
                    nome: usuario.nome,
                    email: usuario.email,
                    telefone: usuario.telefone,
                    endereco: usuario.endereco,
                    data_nascimento: dataNascimentoFrontend
                },
                sessionId: sessionId
            });
        });
    });

    // ROTA: Logout
    router.post('/usuarios/logout', (req, res) => {
        const sessionId = req.headers['session-id'];
        
        if (sessionId && sessoes.has(sessionId)) {
            sessoes.delete(sessionId);
            console.log('🔒 Logout realizado para session:', sessionId);
        }
        
        res.json({ message: 'Logout realizado com sucesso!' });
    });

    // ROTA: Listar todos os usuários (APENAS PARA DEBUG - REMOVER EM PRODUÇÃO)
    router.get('/usuarios/debug', (req, res) => {
        db.all('SELECT id, nome, email, data_nascimento, data_criacao FROM usuarios', (err, rows) => {
            if (err) {
                console.error('❌ Erro ao listar usuários:', err);
                return res.status(500).json({ error: 'Erro interno do servidor' });
            }
            
            // ✅ FORMATAR DATAS PARA O FRONTEND NO DEBUG
            const usuariosFormatados = rows.map(usuario => ({
                ...usuario,
                data_nascimento: formatarDataParaFrontend(usuario.data_nascimento)
            }));
            
            console.log('👥 Usuários no banco:', usuariosFormatados);
            res.json({
                total: rows.length,
                usuarios: usuariosFormatados
            });
        });
    });

    return router;
}

module.exports = configurarRotasAuth;