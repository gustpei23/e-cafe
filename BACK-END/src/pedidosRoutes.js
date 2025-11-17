const express = require('express');
const router = express.Router();

// Configurar rotas de pedidos
function configurarRotasPedidos(db, verificarSessao) {
    
    // ROTA: Obter pedidos do usuário
    router.get('/pedidos', verificarSessao, (req, res) => {
        const usuarioId = req.usuario.id;

        console.log('📦 Buscando pedidos para usuário:', usuarioId);

        // Consulta para obter pedidos com informações completas
        const sql = `
            SELECT 
                p.id,
                p.status,
                p.total,
                p.endereco_entrega,
                p.forma_pagamento,
                p.observacoes,
                p.data_pedido,
                p.data_entrega,
                COUNT(ip.id) as total_itens,
                GROUP_CONCAT(pr.nome) as produtos_nomes
            FROM pedidos p
            LEFT JOIN itens_pedido ip ON p.id = ip.pedido_id
            LEFT JOIN produtos pr ON ip.produto_id = pr.id
            WHERE p.usuario_id = ?
            GROUP BY p.id
            ORDER BY p.data_pedido DESC
            LIMIT 10
        `;

        db.all(sql, [usuarioId], (err, rows) => {
            if (err) {
                console.error('❌ Erro ao buscar pedidos:', err);
                return res.status(500).json({ error: 'Erro interno do servidor' });
            }

            console.log(`✅ ${rows.length} pedidos encontrados para usuário ${usuarioId}`);

            // Formatar os dados para o frontend
            const pedidosFormatados = rows.map(pedido => ({
                id: pedido.id,
                status: pedido.status,
                total: pedido.total,
                endereco_entrega: pedido.endereco_entrega,
                forma_pagamento: pedido.forma_pagamento,
                observacoes: pedido.observacoes,
                data_pedido: pedido.data_pedido,
                data_entrega: pedido.data_entrega,
                total_itens: pedido.total_itens,
                produtos: pedido.produtos_nomes ? pedido.produtos_nomes.split(',') : []
            }));

            res.json(pedidosFormatados);
        });
    });

    // ROTA: Obter detalhes de um pedido específico
    router.get('/pedidos/:id', verificarSessao, (req, res) => {
        const pedidoId = req.params.id;
        const usuarioId = req.usuario.id;

        console.log('📋 Buscando detalhes do pedido:', pedidoId);

        // Consulta para obter detalhes completos do pedido
        const sqlPedido = `
            SELECT 
                p.*,
                u.nome as usuario_nome,
                u.email as usuario_email
            FROM pedidos p
            JOIN usuarios u ON p.usuario_id = u.id
            WHERE p.id = ? AND p.usuario_id = ?
        `;

        const sqlItens = `
            SELECT 
                ip.*,
                pr.nome as produto_nome,
                pr.descricao as produto_descricao,
                pr.imagem_url as produto_imagem
            FROM itens_pedido ip
            JOIN produtos pr ON ip.produto_id = pr.id
            WHERE ip.pedido_id = ?
        `;

        db.get(sqlPedido, [pedidoId, usuarioId], (err, pedido) => {
            if (err) {
                console.error('❌ Erro ao buscar pedido:', err);
                return res.status(500).json({ error: 'Erro interno do servidor' });
            }

            if (!pedido) {
                return res.status(404).json({ error: 'Pedido não encontrado' });
            }

            // Buscar itens do pedido
            db.all(sqlItens, [pedidoId], (err, itens) => {
                if (err) {
                    console.error('❌ Erro ao buscar itens do pedido:', err);
                    return res.status(500).json({ error: 'Erro interno do servidor' });
                }

                const resposta = {
                    ...pedido,
                    itens: itens.map(item => ({
                        ...item,
                        subtotal: item.quantidade * item.preco_unitario
                    }))
                };

                console.log(`✅ Pedido ${pedidoId} carregado com ${itens.length} itens`);
                res.json(resposta);
            });
        });
    });

    // ROTA: Criar novo pedido
    router.post('/pedidos', verificarSessao, (req, res) => {
        const usuarioId = req.usuario.id;
        const { itens, endereco_entrega, forma_pagamento, observacoes } = req.body;

        console.log('🛒 Criando novo pedido para usuário:', usuarioId);

        if (!itens || !Array.isArray(itens) || itens.length === 0) {
            return res.status(400).json({ error: 'Lista de itens é obrigatória' });
        }

        if (!endereco_entrega) {
            return res.status(400).json({ error: 'Endereço de entrega é obrigatório' });
        }

        if (!forma_pagamento) {
            return res.status(400).json({ error: 'Forma de pagamento é obrigatória' });
        }

        // Calcular total do pedido
        const total = itens.reduce((sum, item) => {
            return sum + (item.preco * item.quantidade);
        }, 0);

        // Iniciar transação
        db.serialize(() => {
            db.run('BEGIN TRANSACTION');

            // Inserir pedido
            const sqlPedido = `
                INSERT INTO pedidos (usuario_id, total, endereco_entrega, forma_pagamento, observacoes, status)
                VALUES (?, ?, ?, ?, ?, 'recebido')
            `;

            db.run(sqlPedido, [usuarioId, total, endereco_entrega, forma_pagamento, observacoes || ''], function(err) {
                if (err) {
                    console.error('❌ Erro ao criar pedido:', err);
                    db.run('ROLLBACK');
                    return res.status(500).json({ error: 'Erro ao criar pedido' });
                }

                const pedidoId = this.lastID;
                console.log('✅ Pedido criado com ID:', pedidoId);

                // Inserir itens do pedido
                const sqlItem = `
                    INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario)
                    VALUES (?, ?, ?, ?)
                `;

                let itensInseridos = 0;
                itens.forEach(item => {
                    db.run(sqlItem, [pedidoId, item.produto_id, item.quantidade, item.preco], function(err) {
                        if (err) {
                            console.error('❌ Erro ao inserir item:', err);
                            db.run('ROLLBACK');
                            return res.status(500).json({ error: 'Erro ao adicionar itens ao pedido' });
                        }

                        itensInseridos++;
                        
                        if (itensInseridos === itens.length) {
                            db.run('COMMIT', (err) => {
                                if (err) {
                                    console.error('❌ Erro ao confirmar pedido:', err);
                                    db.run('ROLLBACK');
                                    return res.status(500).json({ error: 'Erro ao finalizar pedido' });
                                }

                                console.log(`✅ Pedido ${pedidoId} finalizado com ${itens.length} itens`);
                                res.status(201).json({
                                    message: 'Pedido criado com sucesso!',
                                    pedido_id: pedidoId,
                                    total: total
                                });
                            });
                        }
                    });
                });
            });
        });
    });

    // ROTA: Atualizar status do pedido
    router.put('/pedidos/:id/status', verificarSessao, (req, res) => {
        const pedidoId = req.params.id;
        const usuarioId = req.usuario.id;
        const { status } = req.body;

        const statusPermitidos = ['recebido', 'preparando', 'pronto', 'entregue', 'cancelado'];

        if (!status || !statusPermitidos.includes(status)) {
            return res.status(400).json({ 
                error: 'Status inválido',
                status_permitidos: statusPermitidos 
            });
        }

        console.log(`🔄 Atualizando pedido ${pedidoId} para status: ${status}`);

        const sql = `
            UPDATE pedidos 
            SET status = ?, 
                data_entrega = CASE WHEN status = 'entregue' AND ? != 'entregue' THEN NULL ELSE data_entrega END
            WHERE id = ? AND usuario_id = ?
        `;

        db.run(sql, [status, status, pedidoId, usuarioId], function(err) {
            if (err) {
                console.error('❌ Erro ao atualizar status:', err);
                return res.status(500).json({ error: 'Erro ao atualizar status do pedido' });
            }

            if (this.changes === 0) {
                return res.status(404).json({ error: 'Pedido não encontrado' });
            }

            console.log(`✅ Status do pedido ${pedidoId} atualizado para: ${status}`);
            res.json({ 
                message: 'Status atualizado com sucesso!',
                pedido_id: pedidoId,
                novo_status: status
            });
        });
    });

    return router;
}

module.exports = configurarRotasPedidos;