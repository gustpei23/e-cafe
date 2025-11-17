// public/js/auth.js - VERSÃO COMPLETA COM CARRINHO

// Funções para cadastro e login
document.addEventListener('DOMContentLoaded', function() {
    console.log('✅ auth.js carregado com sucesso!');

    // Cadastro
    const cadastroForm = document.getElementById('cadastroForm');
    if (cadastroForm) {
        console.log('📝 Formulário de cadastro encontrado');
        
        cadastroForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            // Coletar dados do formulário
            const usuario = {
                nome: document.getElementById('nome').value.trim(),
                email: document.getElementById('email').value.trim().toLowerCase(),
                senha: document.getElementById('senha').value,
                telefone: document.getElementById('telefone').value.trim()
            };

            console.log('📤 Tentando cadastrar:', usuario);

            // Validações básicas
            if (!usuario.nome || !usuario.email || !usuario.senha || !usuario.telefone) {
                mostrarMensagem('Por favor, preencha todos os campos obrigatórios', 'error');
                return;
            }

            if (usuario.senha.length < 6) {
                mostrarMensagem('A senha deve ter pelo menos 6 caracteres', 'error');
                return;
            }

            const termos = document.getElementById('termos');
            if (!termos || !termos.checked) {
                mostrarMensagem('Você deve aceitar os termos de uso', 'error');
                return;
            }

            // Desabilitar botão durante o processamento
            const botaoSubmit = cadastroForm.querySelector('button[type="submit"]');
            const textoOriginal = botaoSubmit.textContent;
            botaoSubmit.textContent = 'Cadastrando...';
            botaoSubmit.disabled = true;

            try {
                // Fazer requisição para o backend
                const response = await fetch('/api/usuarios/cadastro', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(usuario)
                });

                const data = await response.json();
                console.log('📥 Resposta do servidor:', data);

                if (!response.ok) {
                    throw new Error(data.error || 'Erro ao cadastrar usuário');
                }

                // ✅ CORREÇÃO: Verificar se a resposta tem success: true
                if (!data.success) {
                    throw new Error(data.error || 'Erro no cadastro');
                }

                // Sucesso no cadastro
                mostrarMensagem('✅ Cadastro realizado com sucesso! Redirecionando...', 'success');
                
                // ✅ CORREÇÃO: Armazenar sessionId e dados do usuário
                if (data.sessionId && data.usuario) {
                    localStorage.setItem('sessionId', data.sessionId);
                    localStorage.setItem('usuario', JSON.stringify(data.usuario));
                    console.log('🔑 SessionId armazenado:', data.sessionId);
                    console.log('👤 Usuário armazenado:', data.usuario);
                }

                // ✅ CORREÇÃO: Redirecionar para CONTA em vez de login
                setTimeout(() => {
                    window.location.href = '/conta';
                }, 2000);

            } catch (error) {
                console.error('❌ Erro no cadastro:', error);
                mostrarMensagem(`❌ ${error.message}`, 'error');
            } finally {
                // Reabilitar botão
                botaoSubmit.textContent = textoOriginal;
                botaoSubmit.disabled = false;
            }
        });
    }

    // Login
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        console.log('🔐 Formulário de login encontrado');
        
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            // Coletar dados do formulário
            const credenciais = {
                email: document.getElementById('email').value.trim().toLowerCase(),
                senha: document.getElementById('senha').value
            };

            console.log('📤 Tentando login:', credenciais);

            // Validações básicas
            if (!credenciais.email || !credenciais.senha) {
                mostrarMensagem('Por favor, preencha email e senha', 'error');
                return;
            }

            // Desabilitar botão durante o processamento
            const botaoSubmit = loginForm.querySelector('button[type="submit"]');
            const textoOriginal = botaoSubmit.textContent;
            botaoSubmit.textContent = 'Entrando...';
            botaoSubmit.disabled = true;

            try {
                // Fazer requisição para o backend
                const response = await fetch('/api/usuarios/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(credenciais)
                });

                const data = await response.json();
                console.log('📥 Resposta do servidor:', data);

                if (!response.ok) {
                    throw new Error(data.error || 'Erro ao fazer login');
                }

                // ✅ CORREÇÃO: Verificar se a resposta tem success: true
                if (!data.success) {
                    throw new Error(data.error || 'Erro no login');
                }

                // Sucesso no login
                mostrarMensagem('✅ Login realizado com sucesso!', 'success');
                
                // ✅ CORREÇÃO: Armazenar sessionId e dados do usuário
                if (data.sessionId && data.usuario) {
                    localStorage.setItem('sessionId', data.sessionId);
                    localStorage.setItem('usuario', JSON.stringify(data.usuario));
                    console.log('🔑 SessionId armazenado:', data.sessionId);
                    console.log('👤 Usuário armazenado:', data.usuario);
                }

                // ✅ CORREÇÃO: Redirecionar para CONTA em vez de página inicial
                setTimeout(() => {
                    window.location.href = '/conta';
                }, 1000);

            } catch (error) {
                console.error('❌ Erro no login:', error);
                mostrarMensagem(`❌ ${error.message}`, 'error');
            } finally {
                // Reabilitar botão
                botaoSubmit.textContent = textoOriginal;
                botaoSubmit.disabled = false;
            }
        });
    }

    // Verificar se usuário está logado (para outras páginas)
    verificarEstadoLogin();
    
    // Inicializar carrinho quando a página carregar
    atualizarContadorCarrinho();
});

// =============================================
// SISTEMA DE CARRINHO DE COMPRAS
// =============================================

// Função para adicionar item ao carrinho
function adicionarAoCarrinho(produto) {
    if (!verificarEstadoLogin()) {
        mostrarMensagem('Você precisa estar logado para adicionar itens ao carrinho', 'error');
        setTimeout(() => {
            window.location.href = '/login';
        }, 2000);
        return false;
    }

    try {
        // Obter carrinho atual do localStorage
        let carrinho = JSON.parse(localStorage.getItem('carrinho') || '[]');
        
        // Verificar se o produto já está no carrinho
        const itemExistente = carrinho.find(item => item.id === produto.id);
        
        if (itemExistente) {
            // Se já existe, aumenta a quantidade
            itemExistente.quantidade += 1;
        } else {
            // Se não existe, adiciona novo item
            carrinho.push({
                id: produto.id,
                nome: produto.nome,
                preco: produto.preco,
                imagem_url: produto.imagem_url,
                quantidade: 1
            });
        }
        
        // Salvar carrinho atualizado
        localStorage.setItem('carrinho', JSON.stringify(carrinho));
        
        // Atualizar contador do carrinho
        atualizarContadorCarrinho();
        
        mostrarMensagem(`✅ ${produto.nome} adicionado ao carrinho!`, 'success');
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao adicionar ao carrinho:', error);
        mostrarMensagem('Erro ao adicionar item ao carrinho', 'error');
        return false;
    }
}

// Função para remover item do carrinho
function removerDoCarrinho(produtoId) {
    try {
        let carrinho = JSON.parse(localStorage.getItem('carrinho') || '[]');
        carrinho = carrinho.filter(item => item.id !== produtoId);
        localStorage.setItem('carrinho', JSON.stringify(carrinho));
        
        atualizarContadorCarrinho();
        mostrarMensagem('Item removido do carrinho', 'success');
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao remover do carrinho:', error);
        return false;
    }
}

// Função para atualizar quantidade no carrinho
function atualizarQuantidadeCarrinho(produtoId, novaQuantidade) {
    if (novaQuantidade < 1) {
        return removerDoCarrinho(produtoId);
    }
    
    try {
        let carrinho = JSON.parse(localStorage.getItem('carrinho') || '[]');
        const item = carrinho.find(item => item.id === produtoId);
        
        if (item) {
            item.quantidade = novaQuantidade;
            localStorage.setItem('carrinho', JSON.stringify(carrinho));
            atualizarContadorCarrinho();
        }
        
        return true;
        
    } catch (error) {
        console.error('❌ Erro ao atualizar quantidade:', error);
        return false;
    }
}

// Função para obter carrinho
function obterCarrinho() {
    return JSON.parse(localStorage.getItem('carrinho') || '[]');
}

// Função para calcular total do carrinho
function calcularTotalCarrinho() {
    const carrinho = obterCarrinho();
    return carrinho.reduce((total, item) => total + (item.preco * item.quantidade), 0);
}

// Função para atualizar contador do carrinho na UI
function atualizarContadorCarrinho() {
    const carrinho = obterCarrinho();
    const totalItens = carrinho.reduce((total, item) => total + item.quantidade, 0);
    
    // Atualizar todos os contadores na página
    const contadores = document.querySelectorAll('.cart-count');
    contadores.forEach(contador => {
        contador.textContent = totalItens;
        contador.style.display = totalItens > 0 ? 'inline-block' : 'none';
    });
    
    return totalItens;
}

// Função para limpar carrinho
function limparCarrinho() {
    localStorage.removeItem('carrinho');
    atualizarContadorCarrinho();
    mostrarMensagem('Carrinho limpo', 'success');
}

// Função para mostrar mensagens de feedback
function mostrarMensagem(mensagem, tipo = 'success') {
    console.log(`💬 Mensagem [${tipo}]: ${mensagem}`);
    
    // Remove mensagens existentes
    const mensagensExistentes = document.querySelectorAll('.mensagem-flutuante');
    mensagensExistentes.forEach(msg => msg.remove());

    // Cria nova mensagem
    const mensagemDiv = document.createElement('div');
    mensagemDiv.className = `mensagem-flutuante ${tipo}`;
    mensagemDiv.textContent = mensagem;
    mensagemDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        font-weight: bold;
        z-index: 1000;
        animation: slideIn 0.3s ease;
        max-width: 300px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;

    if (tipo === 'success') {
        mensagemDiv.style.backgroundColor = '#27ae60';
    } else {
        mensagemDiv.style.backgroundColor = '#e74c3c';
    }

    document.body.appendChild(mensagemDiv);

    // Adicionar estilos de animação se não existirem
    if (!document.querySelector('#estilo-mensagem')) {
        const estilo = document.createElement('style');
        estilo.id = 'estilo-mensagem';
        estilo.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            .mensagem-flutuante {
                font-family: Arial, sans-serif;
                font-size: 14px;
            }
        `;
        document.head.appendChild(estilo);
    }

    // Remove após 5 segundos
    setTimeout(() => {
        if (mensagemDiv.parentNode) {
            mensagemDiv.remove();
        }
    }, 5000);
}

// Função para verificar se o usuário está logado
function verificarEstadoLogin() {
    const sessionId = localStorage.getItem('sessionId');
    const usuario = localStorage.getItem('usuario');
    
    if (sessionId && usuario) {
        console.log('👤 Usuário logado:', JSON.parse(usuario));
        atualizarUIParaUsuarioLogado(JSON.parse(usuario));
        return true;
    } else {
        console.log('🔒 Usuário não está logado');
        return false;
    }
}

// Função para atualizar a UI quando usuário está logado
function atualizarUIParaUsuarioLogado(usuario) {
    const botaoEntrar = document.querySelector('a[href="/login"]');
    if (botaoEntrar && usuario) {
        botaoEntrar.innerHTML = `<i class="fas fa-user"></i> ${usuario.nome}`;
        botaoEntrar.href = '/conta';
        
        // ✅ CORREÇÃO: Também atualizar o texto se tiver um span
        const texto = botaoEntrar.querySelector('span');
        if (texto) {
            texto.textContent = usuario.nome;
        }
    }
}

// Função para fazer logout
function fazerLogout() {
    const sessionId = localStorage.getItem('sessionId');
    
    if (sessionId) {
        // Fazer requisição para logout no backend
        fetch('/api/usuarios/logout', {
            method: 'POST',
            headers: {
                'session-id': sessionId,
                'Content-Type': 'application/json'
            }
        }).catch(err => console.error('Erro no logout:', err));
    }
    
    // Limpar localStorage (incluindo carrinho)
    localStorage.removeItem('sessionId');
    localStorage.removeItem('usuario');
    localStorage.removeItem('carrinho');
    
    // Redirecionar para página inicial
    window.location.href = '/';
}

// Função para obter headers autenticados (útil para outras requisições)
function getAuthHeaders() {
    const sessionId = localStorage.getItem('sessionId');
    const headers = {
        'Content-Type': 'application/json'
    };
    
    if (sessionId) {
        headers['session-id'] = sessionId;
    }
    
    return headers;
}

// Função para verificar autenticação antes de acessar páginas protegidas
function verificarAutenticacao() {
    if (!verificarEstadoLogin()) {
        mostrarMensagem('Você precisa estar logado para acessar esta página', 'error');
        setTimeout(() => {
            window.location.href = '/login';
        }, 2000);
        return false;
    }
    return true;
}

// Função para verificar autenticação para o carrinho
function verificarAuthCarrinho() {
    if (!verificarEstadoLogin()) {
        mostrarMensagem('Faça login para acessar o carrinho', 'error');
        setTimeout(() => {
            window.location.href = '/login';
        }, 2000);
        return false;
    }
    return true;
}

// Disponibilizar funções globalmente (para uso em outras páginas)
window.authUtils = {
    // Autenticação
    verificarEstadoLogin,
    fazerLogout,
    getAuthHeaders,
    mostrarMensagem,
    verificarAutenticacao,
    verificarAuthCarrinho,
    
    // Carrinho de compras
    adicionarAoCarrinho,
    removerDoCarrinho,
    atualizarQuantidadeCarrinho,
    obterCarrinho,
    calcularTotalCarrinho,
    atualizarContadorCarrinho,
    limparCarrinho
};