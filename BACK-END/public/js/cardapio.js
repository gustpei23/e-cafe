// =============================================
// CARDAPIO.JS - INTEGRADO COM AUTH.JS
// =============================================

class CardapioService {
    constructor() {
        this.produtos = [];
        this.categoriaAtiva = 'todos';
        this.carregando = false;
    }

    // Carregar produtos da API
    async carregarProdutos() {
        if (this.carregando) return;
        
        this.carregando = true;
        const container = document.getElementById('produtos-container');
        
        try {
            console.log('🔄 Carregando produtos da API...');
            
            // Mostrar loading
            if (container) {
                container.innerHTML = '<div class="loading"><i class="fas fa-spinner"></i><p>Carregando cardápio...</p></div>';
            }

            const response = await fetch('/api/produtos');
            
            if (!response.ok) {
                throw new Error(`Erro ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            this.produtos = data.produtos || data;
            console.log(`✅ ${this.produtos.length} produtos carregados`);

            this.exibirProdutos(this.produtos);
            
        } catch (error) {
            console.error('❌ Erro ao carregar produtos:', error);
            this.mostrarErro('Erro ao carregar o cardápio. Tente novamente.');
        } finally {
            this.carregando = false;
        }
    }

    // Exibir produtos na tela
    exibirProdutos(produtos) {
        const container = document.getElementById('produtos-container');
        if (!container) return;

        if (!produtos || produtos.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-coffee"></i>
                    <h3>Nenhum produto disponível</h3>
                    <p>O cardápio está vazio no momento.</p>
                </div>
            `;
            return;
        }

        const produtosFiltrados = this.categoriaAtiva === 'todos' 
            ? produtos 
            : produtos.filter(produto => produto.categoria === this.categoriaAtiva);

        if (produtosFiltrados.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-search"></i>
                    <h3>Nenhum produto nesta categoria</h3>
                    <p>Tente selecionar outra categoria.</p>
                </div>
            `;
            return;
        }

        // Obter carrinho atual
        const carrinho = window.authUtils ? window.authUtils.obterCarrinho() : [];

        container.innerHTML = produtosFiltrados.map(produto => {
            const produtoNoCarrinho = carrinho.find(item => item.id === produto.id);
            const quantidade = produtoNoCarrinho ? produtoNoCarrinho.quantidade : 0;

            // Tratamento para imagem
            const imagemUrl = produto.imagem_url && produto.imagem_url.trim() !== '' 
                ? produto.imagem_url 
                : 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80';

            // Tratamento para produto novo
            const isNovo = produto.novo === 1 || produto.novo === true;

            // Descrição padrão
            const descricao = produto.descricao && produto.descricao.trim() !== '' 
                ? produto.descricao 
                : 'Delicioso produto preparado com ingredientes selecionados.';

            return `
                <div class="product-card ${isNovo ? 'new' : ''}">
                    <img src="${imagemUrl}" alt="${produto.nome}" class="product-image" 
                         onerror="this.src='https://images.unsplash.com/photo-1544787219-7f47ccb76574?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&q=80'">
                    <div class="product-info">
                        <div class="product-category">${this.formatarCategoria(produto.categoria)}</div>
                        <h3 class="product-name">${produto.nome}</h3>
                        <p class="product-description">${descricao}</p>
                        <div class="product-price">R$ ${produto.preco.toFixed(2).replace('.', ',')}</div>
                        <div class="product-actions">
                            <div class="btn-quantity">
                                <button onclick="cardapioService.alterarQuantidade(${produto.id}, -1)" ${quantidade === 0 ? 'disabled' : ''}>
                                    <i class="fas fa-minus"></i>
                                </button>
                                <span class="quantity">${quantidade}</span>
                                <button onclick="cardapioService.alterarQuantidade(${produto.id}, 1)">
                                    <i class="fas fa-plus"></i>
                                </button>
                            </div>
                            <button class="btn btn-primary btn-adicionar" 
                                    onclick="cardapioService.adicionarAoCarrinho(${produto.id})" 
                                    ${quantidade > 0 ? 'style="display:none;"' : ''}>
                                <i class="fas fa-cart-plus"></i> Adicionar
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Formatador de categoria
    formatarCategoria(categoria) {
        const categorias = {
            'cafes': 'Cafés Especiais',
            'bolos': 'Bolos',
            'salgados': 'Salgados',
            'sucos': 'Sucos Naturais',
            'chas': 'Chás'
        };
        return categorias[categoria] || categoria;
    }

    // Alterar quantidade no carrinho
    alterarQuantidade(produtoId, mudanca) {
        // Verificar se está logado
        if (!window.authUtils || !window.authUtils.verificarEstadoLogin()) {
            this.mostrarMensagem('Faça login para adicionar itens ao carrinho', 'error');
            setTimeout(() => {
                window.location.href = '/login';
            }, 2000);
            return;
        }

        const produto = this.produtos.find(p => p.id === produtoId);
        if (!produto) {
            console.error('❌ Produto não encontrado:', produtoId);
            this.mostrarMensagem('Erro: Produto não encontrado', 'error');
            return;
        }

        const carrinho = window.authUtils.obterCarrinho();
        let itemCarrinho = carrinho.find(item => item.id === produtoId);
        
        if (!itemCarrinho && mudanca > 0) {
            // Usar a função do auth.js para adicionar
            const sucesso = window.authUtils.adicionarAoCarrinho(produto);
            if (sucesso) {
                this.exibirProdutos(this.produtos);
            }
            return;
        }

        if (itemCarrinho) {
            const novaQuantidade = itemCarrinho.quantidade + mudanca;
            
            if (novaQuantidade <= 0) {
                // Remover item
                window.authUtils.removerDoCarrinho(produtoId);
                this.mostrarMensagem('Item removido do carrinho');
            } else {
                // Atualizar quantidade
                window.authUtils.atualizarQuantidadeCarrinho(produtoId, novaQuantidade);
                this.mostrarMensagem(`${produto.nome}: ${novaQuantidade} unidade(s)`);
            }
            
            // Atualizar interface
            if (window.authUtils.atualizarContadorCarrinho) {
                window.authUtils.atualizarContadorCarrinho();
            }
            this.exibirProdutos(this.produtos);
        }
    }

    // Adicionar ao carrinho (função rápida)
    adicionarAoCarrinho(produtoId) {
        this.alterarQuantidade(produtoId, 1);
    }

    // Filtrar por categoria
    filtrarPorCategoria(categoria) {
        this.categoriaAtiva = categoria;
        
        // Atualizar botões ativos
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.category === categoria);
        });
        
        // Exibir produtos filtrados
        this.exibirProdutos(this.produtos);
    }

    // Mostrar mensagem
    mostrarMensagem(mensagem, tipo = 'success') {
        if (window.authUtils && window.authUtils.mostrarMensagem) {
            window.authUtils.mostrarMensagem(mensagem, tipo);
        } else {
            // Fallback simples
            const notification = document.createElement('div');
            notification.className = `cart-notification ${tipo}`;
            notification.innerHTML = `
                <i class="fas ${tipo === 'error' ? 'fa-exclamation-circle' : 'fa-check-circle'}"></i>
                ${mensagem}
            `;
            
            if (tipo === 'error') {
                notification.style.background = '#dc3545';
            }
            
            document.body.appendChild(notification);
            
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
            }, 3000);
        }
    }

    // Mostrar erro
    mostrarErro(mensagem) {
        const container = document.getElementById('produtos-container');
        if (container) {
            container.innerHTML = `
                <div class="error-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h3>Erro ao carregar cardápio</h3>
                    <p>${mensagem}</p>
                    <button onclick="cardapioService.carregarProdutos()" class="btn btn-primary">
                        <i class="fas fa-redo"></i> Tentar Novamente
                    </button>
                </div>
            `;
        }
    }

    // Inicializar
    inicializar() {
        console.log('🏪 Inicializando serviço do cardápio...');
        
        // Configurar eventos dos botões de categoria
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.filtrarPorCategoria(btn.dataset.category);
            });
        });

        // Carregar produtos
        this.carregarProdutos();

        // Atualizar contador do carrinho
        if (window.authUtils && window.authUtils.atualizarContadorCarrinho) {
            window.authUtils.atualizarContadorCarrinho();
        }
    }
}

// Inicializar quando a página carregar
document.addEventListener('DOMContentLoaded', function() {
    // Aguardar o auth.js carregar
    if (typeof window.authUtils === 'undefined') {
        console.log('⏳ Aguardando auth.js carregar...');
        const checkAuth = setInterval(() => {
            if (typeof window.authUtils !== 'undefined') {
                clearInterval(checkAuth);
                iniciarCardapio();
            }
        }, 100);
    } else {
        iniciarCardapio();
    }

    function iniciarCardapio() {
        window.cardapioService = new CardapioService();
        window.cardapioService.inicializar();

        // Configurar botão de logout se estiver logado
        const logoutBtn = document.getElementById('logoutBtn');
        const loginBtn = document.getElementById('loginButton');
        
        if (window.authUtils.verificarEstadoLogin()) {
            if (logoutBtn) logoutBtn.style.display = 'inline-block';
            if (loginBtn) loginBtn.style.display = 'none';
            
            if (logoutBtn) {
                logoutBtn.addEventListener('click', function() {
                    window.authUtils.fazerLogout();
                });
            }
        } else {
            if (logoutBtn) logoutBtn.style.display = 'none';
            if (loginBtn) loginBtn.style.display = 'inline-block';
        }
    }
});

// Funções globais para debug
window.debugCardapio = function() {
    console.log('🔍 Debug do Cardápio:');
    console.log('📦 Produtos carregados:', window.cardapioService?.produtos);
    console.log('🎯 Categoria ativa:', window.cardapioService?.categoriaAtiva);
    console.log('🛒 Carrinho:', window.authUtils?.obterCarrinho());
    console.log('👤 Usuário logado:', window.authUtils?.verificarEstadoLogin());
};

window.recarregarCardapio = function() {
    if (window.cardapioService) {
        window.cardapioService.carregarProdutos();
    }
};