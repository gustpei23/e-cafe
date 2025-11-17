// cardapioRoutes.js
const express = require('express');
const router = express.Router();

// Configurar rotas do cardápio
function configurarRotasCardapio(db) {
    
    // ROTA: Listar todos os produtos
    router.get('/produtos', (req, res) => {
        const categoria = req.query.categoria;
        
        console.log('📦 Recebida requisição para listar produtos');
        console.log('🎯 Categoria filtro:', categoria || 'todas');
        
        let sql = 'SELECT * FROM produtos WHERE disponivel = 1';
        let params = [];
        
        // Filtrar por categoria se fornecida
        if (categoria && categoria !== 'todos') {
            sql += ' AND categoria = ?';
            params.push(categoria);
            console.log('🔍 Aplicando filtro de categoria:', categoria);
        }
        
        // Ordenar por data de criação (novos primeiro)
        sql += ' ORDER BY data_criacao DESC';
        
        console.log('📊 Executando consulta SQL:', sql);
        console.log('📋 Parâmetros:', params);
        
        // Executar consulta
        db.all(sql, params, (err, rows) => {
            if (err) {
                console.error('❌ Erro ao buscar produtos:', err.message);
                res.status(500).json({ error: err.message });
                return;
            }
            
            console.log(`✅ ${rows.length} produtos encontrados`);
            res.json(rows);
        });
    });

    // ROTA: Buscar produto por ID
    router.get('/produtos/:id', (req, res) => {
        const id = req.params.id;
        
        console.log(`📦 Buscando produto por ID: ${id}`);
        
        if (!id || isNaN(id)) {
            console.log('❌ ID inválido:', id);
            return res.status(400).json({ error: 'ID do produto inválido' });
        }
        
        db.get('SELECT * FROM produtos WHERE id = ? AND disponivel = 1', [id], (err, row) => {
            if (err) {
                console.error('❌ Erro ao buscar produto:', err.message);
                res.status(500).json({ error: err.message });
                return;
            }
            
            if (!row) {
                console.log('❌ Produto não encontrado ID:', id);
                res.status(404).json({ error: 'Produto não encontrado' });
                return;
            }
            
            console.log('✅ Produto encontrado:', row.nome);
            res.json(row);
        });
    });

    // ROTA: Buscar produtos por categoria
    router.get('/produtos/categoria/:categoria', (req, res) => {
        const categoria = req.params.categoria;
        
        console.log(`📦 Buscando produtos da categoria: ${categoria}`);
        
        const categoriasValidas = ['cafes', 'bolos', 'salgados', 'sucos', 'chas'];
        
        if (!categoriasValidas.includes(categoria)) {
            console.log('❌ Categoria inválida:', categoria);
            return res.status(400).json({ 
                error: 'Categoria inválida',
                categorias_validas: categoriasValidas 
            });
        }
        
        db.all(
            'SELECT * FROM produtos WHERE categoria = ? AND disponivel = 1 ORDER BY data_criacao DESC',
            [categoria],
            (err, rows) => {
                if (err) {
                    console.error('❌ Erro ao buscar produtos por categoria:', err.message);
                    res.status(500).json({ error: err.message });
                    return;
                }
                
                console.log(`✅ ${rows.length} produtos encontrados na categoria ${categoria}`);
                res.json(rows);
            }
        );
    });

    // ROTA: Listar categorias disponíveis
    router.get('/categorias', (req, res) => {
        console.log('📂 Listando categorias disponíveis');
        
        db.all(
            `SELECT categoria, COUNT(*) as total 
             FROM produtos 
             WHERE disponivel = 1 
             GROUP BY categoria 
             ORDER BY categoria`,
            (err, rows) => {
                if (err) {
                    console.error('❌ Erro ao buscar categorias:', err.message);
                    res.status(500).json({ error: err.message });
                    return;
                }
                
                const categorias = rows.map(row => ({
                    nome: row.categoria,
                    total: row.total,
                    nome_exibicao: formatarCategoria(row.categoria)
                }));
                
                console.log(`✅ ${categorias.length} categorias encontradas`);
                res.json(categorias);
            }
        );
    });

    // ROTA: Produtos novos
    router.get('/produtos-novos', (req, res) => {
        console.log('🆕 Buscando produtos novos');
        
        db.all(
            `SELECT * FROM produtos 
             WHERE novo = 1 AND disponivel = 1 
             ORDER BY data_criacao DESC 
             LIMIT 10`,
            (err, rows) => {
                if (err) {
                    console.error('❌ Erro ao buscar produtos novos:', err.message);
                    res.status(500).json({ error: err.message });
                    return;
                }
                
                console.log(`✅ ${rows.length} produtos novos encontrados`);
                res.json(rows);
            }
        );
    });

    // Função auxiliar para formatar categoria para exibição
    function formatarCategoria(categoria) {
        const formatos = {
            'cafes': 'Cafés Especiais',
            'bolos': 'Bolos',
            'salgados': 'Salgados',
            'sucos': 'Sucos Naturais',
            'chas': 'Chás'
        };
        return formatos[categoria] || categoria;
    }

    return router;
}

module.exports = configurarRotasCardapio;