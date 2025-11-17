// usuariosRoutes.js
const express = require('express');
const router = express.Router();

// Configurar rotas de usuários
function configurarRotasUsuarios(db, verificarSessao) {
    
    // Funções de formatação de data
    function formatarDataParaBanco(dataBrasileira) {
        if (!dataBrasileira || dataBrasileira === '') {
            return null;
        }
        
        if (/^\d{4}-\d{2}-\d{2}$/.test(dataBrasileira)) {
            return dataBrasileira;
        }
        
        const partes = dataBrasileira.split('/');
        if (partes.length === 3) {
            const [dia, mes, ano] = partes;
            return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
        }
        
        console.warn('⚠️ Formato de data inválido:', dataBrasileira);
        return null;
    }

    function formatarDataParaFrontend(dataAmericana) {
        if (!dataAmericana || dataAmericana === '') {
            return null;
        }
        
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(dataAmericana)) {
            return dataAmericana;
        }
        
        const partes = dataAmericana.split('-');
        if (partes.length === 3) {
            const [ano, mes, dia] = partes;
            return `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${ano}`;
        }
        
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

    // ROTA: Obter perfil do usuário
    router.get('/usuarios/perfil', verificarSessao, (req, res) => {
        db.get(
            'SELECT id, nome, email, telefone, endereco, data_nascimento, data_criacao FROM usuarios WHERE id = ?',
            [req.usuario.id],
            (err, usuario) => {
                if (err) {
                    console.error('❌ Erro ao buscar perfil:', err);
                    return res.status(500).json({ error: 'Erro interno do servidor' });
                }

                if (!usuario) {
                    return res.status(404).json({ error: 'Usuário não encontrado' });
                }

                // ✅ FORMATAR DATA PARA O FRONTEND
                const dataNascimentoFrontend = formatarDataParaFrontend(usuario.data_nascimento);
                usuario.data_nascimento = dataNascimentoFrontend;

                console.log('📋 Perfil carregado - Data de nascimento (frontend):', usuario.data_nascimento);
                res.json(usuario);
            }
        );
    });

    // ROTA: Atualizar perfil do usuário
    router.put('/usuarios/perfil', verificarSessao, (req, res) => {
        const { nome, telefone, endereco, data_nascimento } = req.body;
        const usuarioId = req.usuario.id;

        console.log('📝 Atualizando perfil para usuário:', usuarioId);
        console.log('📅 Nova data de nascimento (recebida do frontend):', data_nascimento);

        if (!nome) {
            return res.status(400).json({ error: 'Nome é obrigatório' });
        }

        // ✅ FORMATAR DATA PARA O BANCO
        const dataNascimentoFormatada = formatarDataParaBanco(data_nascimento);
        console.log('📅 Data de nascimento (formatada para banco):', dataNascimentoFormatada);

        db.run(
            `UPDATE usuarios 
             SET nome = ?, telefone = ?, endereco = ?, data_nascimento = ?
             WHERE id = ?`,
            [nome, telefone, endereco, dataNascimentoFormatada, usuarioId],
            function(err) {
                if (err) {
                    console.error('❌ Erro ao atualizar perfil:', err);
                    return res.status(500).json({ error: 'Erro ao atualizar perfil' });
                }

                if (this.changes === 0) {
                    return res.status(404).json({ error: 'Usuário não encontrado' });
                }

                console.log('✅ Perfil atualizado com sucesso');
                
                res.json({
                    message: 'Perfil atualizado com sucesso!',
                    usuario: {
                        id: usuarioId,
                        nome,
                        telefone,
                        endereco,
                        data_nascimento: data_nascimento // Mantém o formato do frontend
                    }
                });
            }
        );
    });

    // ROTA: Alterar senha do usuário (CORRIGIDA)
    router.put('/usuarios/senha', verificarSessao, (req, res) => {
        const usuarioId = req.usuario.id;
        const { senha_atual, nova_senha, confirmar_senha } = req.body;

        console.log('🔐 Tentativa de alteração de senha para usuário:', usuarioId);
        console.log('📨 Dados recebidos:', { 
            senha_atual: senha_atual ? '***' : 'vazia', 
            nova_senha: nova_senha ? '***' : 'vazia', 
            confirmar_senha: confirmar_senha ? '***' : 'vazia' 
        });

        // Validações
        if (!senha_atual || !nova_senha || !confirmar_senha) {
            console.log('❌ Campos obrigatórios faltando');
            return res.status(400).json({ error: 'Todos os campos são obrigatórios' });
        }

        if (nova_senha !== confirmar_senha) {
            console.log('❌ Senhas não coincidem');
            return res.status(400).json({ error: 'A nova senha e a confirmação não coincidem' });
        }

        if (nova_senha.length < 6) {
            console.log('❌ Senha muito curta');
            return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres' });
        }

        // Buscar usuário para verificar senha atual
        db.get('SELECT id, senha FROM usuarios WHERE id = ?', [usuarioId], (err, usuario) => {
            if (err) {
                console.error('❌ Erro ao buscar usuário:', err);
                return res.status(500).json({ error: 'Erro interno do servidor' });
            }

            if (!usuario) {
                console.log('❌ Usuário não encontrado');
                return res.status(404).json({ error: 'Usuário não encontrado' });
            }

            console.log('🔍 Verificando senha atual...');
            console.log('📊 Senha atual fornecida:', senha_atual);
            console.log('📊 Senha atual no banco:', usuario.senha);

            // Verificar senha atual (sem hash por enquanto)
            if (senha_atual !== usuario.senha) {
                console.log('❌ Senha atual incorreta para usuário:', usuarioId);
                return res.status(401).json({ error: 'Senha atual incorreta' });
            }

            // Verificar se a nova senha é igual à atual
            if (senha_atual === nova_senha) {
                console.log('❌ Nova senha igual à atual');
                return res.status(400).json({ error: 'A nova senha não pode ser igual à senha atual' });
            }

            console.log('✅ Validações passadas, atualizando senha...');

            // Atualizar senha
            db.run('UPDATE usuarios SET senha = ? WHERE id = ?', [nova_senha, usuarioId], function(err) {
                if (err) {
                    console.error('❌ Erro ao atualizar senha:', err);
                    return res.status(500).json({ error: 'Erro ao atualizar senha' });
                }

                console.log('✅ Senha atualizada com sucesso para usuário:', usuarioId);
                console.log('📊 Changes:', this.changes);
                
                // Registrar a alteração de senha
                console.log(`📝 Alteração de senha registrada para usuário ${usuarioId} em ${new Date().toISOString()}`);
                
                res.json({ 
                    message: 'Senha alterada com sucesso!',
                    timestamp: new Date().toISOString()
                });
            });
        });
    });

    return router;
}

module.exports = configurarRotasUsuarios;