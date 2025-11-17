// preferenciasRoutes.js
const express = require('express');
const router = express.Router();

// =============================================
// ROTAS DE PREFERÊNCIAS
// =============================================

// Função para configurar as rotas de preferências
function configurarRotasPreferencias(db, verificarSessao) {
    
    // ROTA: Obter preferências do usuário
    router.get('/preferencias', verificarSessao, (req, res) => {
        console.log('📋 Solicitando preferências para usuário:', req.usuario.id);
        
        db.all(
            'SELECT tipo, valor FROM preferencias WHERE usuario_id = ?',
            [req.usuario.id],
            (err, rows) => {
                if (err) {
                    console.error('❌ Erro ao buscar preferências:', err);
                    return res.status(500).json({ error: 'Erro interno do servidor' });
                }

                console.log(`📊 Encontradas ${rows.length} preferências`);

                // Organizar preferências por tipo
                const preferencias = {};
                rows.forEach(row => {
                    if (!preferencias[row.tipo]) {
                        preferencias[row.tipo] = [];
                    }
                    preferencias[row.tipo].push(row.valor);
                });

                res.json(preferencias);
            }
        );
    });

    // ROTA: Salvar preferências do usuário
    router.post('/preferencias', verificarSessao, (req, res) => {
        const { preferencias } = req.body;
        const usuarioId = req.usuario.id;

        console.log('💾 Salvando preferências para usuário:', usuarioId, preferencias);

        if (!preferencias) {
            return res.status(400).json({ error: 'Dados de preferências são obrigatórios' });
        }

        // Iniciar transação
        db.serialize(() => {
            // Deletar preferências antigas
            db.run('DELETE FROM preferencias WHERE usuario_id = ?', [usuarioId], function(err) {
                if (err) {
                    console.error('❌ Erro ao limpar preferências:', err);
                    return res.status(500).json({ error: 'Erro ao salvar preferências' });
                }

                console.log(`🗑️ Limpas ${this.changes} preferências antigas`);

                // Inserir novas preferências
                const stmt = db.prepare('INSERT INTO preferencias (usuario_id, tipo, valor) VALUES (?, ?, ?)');
                let insertsCompletos = 0;
                let totalInserts = 0;

                // Calcular total de inserts
                Object.keys(preferencias).forEach(tipo => {
                    totalInserts += preferencias[tipo].length;
                });

                console.log(`📝 Total de inserts necessários: ${totalInserts}`);

                // Se não há preferências, retornar sucesso
                if (totalInserts === 0) {
                    console.log('✅ Nenhuma preferência para salvar');
                    return res.json({ 
                        message: 'Preferências salvas com sucesso!',
                        salvas: 0
                    });
                }

                // Inserir cada preferência
                Object.keys(preferencias).forEach(tipo => {
                    preferencias[tipo].forEach(valor => {
                        stmt.run([usuarioId, tipo, valor], (err) => {
                            if (err) {
                                console.error('❌ Erro ao inserir preferência:', err);
                            } else {
                                console.log(`✅ Preferência salva: ${tipo} - ${valor}`);
                            }
                            
                            insertsCompletos++;
                            
                            // Quando todos os inserts terminarem
                            if (insertsCompletos === totalInserts) {
                                stmt.finalize();
                                console.log(`🎉 Todas as ${insertsCompletos} preferências salvas`);
                                res.json({ 
                                    message: 'Preferências salvas com sucesso!',
                                    salvas: insertsCompletos
                                });
                            }
                        });
                    });
                });
            });
        });
    });

    // ROTA: Limpar todas as preferências do usuário
    router.delete('/preferencias', verificarSessao, (req, res) => {
        const usuarioId = req.usuario.id;
        
        console.log('🗑️ Limpando todas as preferências para usuário:', usuarioId);

        db.run('DELETE FROM preferencias WHERE usuario_id = ?', [usuarioId], function(err) {
            if (err) {
                console.error('❌ Erro ao limpar preferências:', err);
                return res.status(500).json({ error: 'Erro ao limpar preferências' });
            }

            console.log(`✅ ${this.changes} preferências removidas`);
            res.json({ 
                message: 'Preferências removidas com sucesso!',
                removidas: this.changes
            });
        });
    });

    return router;
}

module.exports = configurarRotasPreferencias;