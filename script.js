// Configuração da API
const API_BASE_URL = 'http://localhost:8086';
let authToken = localStorage.getItem('authToken');
let currentUser = null;

// Utility Functions
function showLoading() {
    document.getElementById('loading').classList.add('show');
}

function hideLoading() {
    document.getElementById('loading').classList.remove('show');
}

function showMessage(elementId, message, type = 'info') {
    const messageEl = document.getElementById(elementId);
    messageEl.textContent = message;
    messageEl.className = `message ${type}`;
    
    // Auto hide after 5 seconds
    setTimeout(() => {
        messageEl.textContent = '';
        messageEl.className = 'message';
    }, 5000);
}

function showSection(sectionName) {
    // Hide all sections
    const sections = document.querySelectorAll('.section');
    sections.forEach(section => section.classList.remove('active'));
    
    // Show target section
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Load data for specific sections
    if (sectionName === 'eventos') {
        loadEventos();
    } else if (sectionName === 'inscricoes') {
        loadInscricoes();
    }
}

function updateNavigation() {
    const nav = document.getElementById('nav');
    const logoutBtn = nav.querySelector('.logout-btn');
    
    if (authToken) {
        logoutBtn.style.display = 'inline-block';
        showSection('eventos');
    } else {
        logoutBtn.style.display = 'none';
        showSection('login');
    }
}

// API Functions
async function apiCall(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const config = {
        headers: {
            'Content-Type': 'application/json',
            ...(authToken && { 'Authorization': `Bearer ${authToken}` })
        },
        ...options
    };
    
    if (config.body && typeof config.body === 'object') {
        config.body = JSON.stringify(config.body);
    }
    
    try {
        const response = await fetch(url, config);
        
        if (response.status === 401) {
            logout();
            throw new Error('Sessão expirada. Faça login novamente.');
        }
        
        const contentType = response.headers.get('content-type');
        let data = null;
        
        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            data = await response.text();
        }
        
        if (!response.ok) {
            throw new Error(data.message || data || 'Erro na requisição');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// Authentication Functions
async function login(email, senha) {
    showLoading();
    try {
        const response = await apiCall('/auth/login', {
            method: 'POST',
            body: { email, senha }
        });
        
        if (response.token) {
            authToken = response.token;
            localStorage.setItem('authToken', authToken);
            currentUser = { email };
            updateNavigation();
            showMessage('login-message', 'Login realizado com sucesso!', 'success');
        }
    } catch (error) {
        showMessage('login-message', error.message || 'Erro ao fazer login', 'error');
    } finally {
        hideLoading();
    }
}

async function register(nomeUsuario, emailUsuario, senhaUsuario) {
    showLoading();
    try {
        await apiCall('/usuarios', {
            method: 'POST',
            body: {
                nomeUsuario,
                emailUsuario,
                senhaUsuario,
                roles: ['USER']
            }
        });
        
        showMessage('register-message', 'Usuário cadastrado com sucesso! Faça login.', 'success');
        
        // Clear form and switch to login after 2 seconds
        setTimeout(() => {
            document.getElementById('register-form').reset();
            showSection('login');
        }, 2000);
    } catch (error) {
        showMessage('register-message', error.message || 'Erro ao cadastrar usuário', 'error');
    } finally {
        hideLoading();
    }
}

function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    updateNavigation();
}

// Event Functions
async function loadEventos() {
    showLoading();
    try {
        const eventos = await apiCall('/eventos');
        displayEventos(eventos);
    } catch (error) {
        console.error('Erro ao carregar eventos:', error);
        showMessage('eventos-message', error.message || 'Erro ao carregar eventos', 'error');
    } finally {
        hideLoading();
    }
}

function displayEventos(eventos) {
    const container = document.getElementById('eventos-list');
    
    if (!eventos || eventos.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>Nenhum evento encontrado</h3>
                <p>Não há eventos disponíveis no momento.</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = eventos.map(evento => `
        <div class="event-card">
            <h3>${evento.tituloEvento}</h3>
            <p>${evento.descricaoEvento}</p>
            <div class="event-meta">
                <div>
                    <div class="event-date-time">${formatDate(evento.dataEvento)} às ${evento.horaEvento}</div>
                    <div>📍 ${evento.localEvento}</div>
                </div>
                <div class="event-capacity">
                    ${evento.vagasDisponiveisEvento}/${evento.vagasTotaisEvento} vagas
                </div>
            </div>
            <div class="event-actions">
                ${evento.vagasDisponiveisEvento > 0 ? 
                    `<button class="btn btn-success btn-small" onclick="inscreverEvento(${evento.codigoEvento})">
                        Inscrever-se
                    </button>` :
                    '<span class="btn btn-secondary btn-small" style="cursor: not-allowed;">Esgotado</span>'
                }
                <button class="btn btn-danger btn-small" onclick="deleteEvento(${evento.codigoEvento})">
                    Excluir
                </button>
            </div>
        </div>
    `).join('');
}

async function createEvento(eventoData) {
    showLoading();
    try {
        await apiCall('/eventos', {
            method: 'POST',
            body: eventoData
        });
        
        showMessage('create-event-message', 'Evento criado com sucesso!', 'success');
        document.getElementById('create-event-form').reset();
        
        // Switch to events list after 2 seconds
        setTimeout(() => {
            showSection('eventos');
        }, 2000);
    } catch (error) {
        showMessage('create-event-message', error.message || 'Erro ao criar evento', 'error');
    } finally {
        hideLoading();
    }
}

async function deleteEvento(eventoId) {
    if (!confirm('Tem certeza que deseja excluir este evento?')) {
        return;
    }
    
    showLoading();
    try {
        await apiCall(`/eventos/${eventoId}`, {
            method: 'DELETE'
        });
        
        // Reload events
        await loadEventos();
        showMessage('eventos-message', 'Evento excluído com sucesso!', 'success');
    } catch (error) {
        showMessage('eventos-message', error.message || 'Erro ao excluir evento', 'error');
    } finally {
        hideLoading();
    }
}

// Subscription Functions
async function inscreverEvento(eventoId) {
    if (!authToken) {
        alert('Você precisa estar logado para se inscrever em um evento.');
        showSection('login');
        return;
    }
    
    showLoading();
    try {
        // Get current user ID (you might need to implement a way to get this)
        // For now, we'll use a placeholder
        const inscricaoData = {
            codigoUsuario: 1, // This should be the actual logged user ID
            codigoEvento: eventoId
        };
        
        await apiCall('/inscricoes', {
            method: 'POST',
            body: inscricaoData
        });
        
        // Reload events to update available spots
        await loadEventos();
        alert('Inscrição realizada com sucesso!');
    } catch (error) {
        alert(error.message || 'Erro ao realizar inscrição');
    } finally {
        hideLoading();
    }
}

async function loadInscricoes() {
    if (!authToken) {
        showSection('login');
        return;
    }
    
    showLoading();
    try {
        const inscricoes = await apiCall('/inscricoes');
        displayInscricoes(inscricoes);
    } catch (error) {
        console.error('Erro ao carregar inscrições:', error);
        showMessage('inscricoes-message', error.message || 'Erro ao carregar inscrições', 'error');
    } finally {
        hideLoading();
    }
}

function displayInscricoes(inscricoes) {
    const container = document.getElementById('inscricoes-list');
    
    if (!inscricoes || inscricoes.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>Nenhuma inscrição encontrada</h3>
                <p>Você ainda não se inscreveu em nenhum evento.</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = inscricoes.map(inscricao => `
        <div class="subscription-card">
            <div class="subscription-info">
                <h4>Evento #${inscricao.codigoEvento}</h4>
                <p>Inscrito em: ${formatDate(inscricao.dataInscricao)} às ${inscricao.horaInscricao}</p>
            </div>
            <div class="subscription-date">
                <button class="btn btn-danger btn-small" onclick="cancelInscricao(${inscricao.codigoInscricao})">
                    Cancelar
                </button>
            </div>
        </div>
    `).join('');
}

async function cancelInscricao(inscricaoId) {
    if (!confirm('Tem certeza que deseja cancelar esta inscrição?')) {
        return;
    }
    
    showLoading();
    try {
        await apiCall(`/inscricoes/${inscricaoId}`, {
            method: 'DELETE'
        });
        
        // Reload subscriptions
        await loadInscricoes();
        showMessage('inscricoes-message', 'Inscrição cancelada com sucesso!', 'success');
    } catch (error) {
        showMessage('inscricoes-message', error.message || 'Erro ao cancelar inscrição', 'error');
    } finally {
        hideLoading();
    }
}

// Utility Functions
function formatDate(dateString) {
    if (!dateString) return '';
    
    try {
        const date = new Date(dateString + 'T00:00:00');
        return date.toLocaleDateString('pt-BR');
    } catch (error) {
        return dateString;
    }
}

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function setMinDate() {
    // Set minimum date to today for event creation
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const dateInput = document.getElementById('event-date');
    if (dateInput) {
        dateInput.min = tomorrow.toISOString().split('T')[0];
    }
}

// Event Listeners
document.addEventListener('DOMContentLoaded', function() {
    // Set minimum date for event creation
    setMinDate();
    
    // Check if user is already logged in
    if (authToken) {
        updateNavigation();
    } else {
        showSection('login');
    }
    
    // Login form
    document.getElementById('login-form').addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const email = document.getElementById('login-email').value;
        const senha = document.getElementById('login-password').value;
        
        if (!validateEmail(email)) {
            showMessage('login-message', 'Por favor, digite um email válido', 'error');
            return;
        }
        
        if (senha.length < 6) {
            showMessage('login-message', 'A senha deve ter pelo menos 6 caracteres', 'error');
            return;
        }
        
        await login(email, senha);
    });
    
    // Register form
    document.getElementById('register-form').addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const nomeUsuario = document.getElementById('register-name').value.trim();
        const emailUsuario = document.getElementById('register-email').value.trim();
        const senhaUsuario = document.getElementById('register-password').value;
        
        // Validation
        if (nomeUsuario.length < 2) {
            showMessage('register-message', 'Nome deve ter pelo menos 2 caracteres', 'error');
            return;
        }
        
        if (!validateEmail(emailUsuario)) {
            showMessage('register-message', 'Por favor, digite um email válido', 'error');
            return;
        }
        
        if (senhaUsuario.length < 6) {
            showMessage('register-message', 'A senha deve ter pelo menos 6 caracteres', 'error');
            return;
        }
        
        await register(nomeUsuario, emailUsuario, senhaUsuario);
    });
    
    // Create event form
    document.getElementById('create-event-form').addEventListener('submit', async function(e) {
        e.preventDefault();
        
        if (!authToken) {
            alert('Você precisa estar logado para criar um evento.');
            showSection('login');
            return;
        }
        
        const tituloEvento = document.getElementById('event-title').value.trim();
        const descricaoEvento = document.getElementById('event-description').value.trim();
        const dataEvento = document.getElementById('event-date').value;
        const horaEvento = document.getElementById('event-time').value;
        const localEvento = document.getElementById('event-location').value.trim();
        const vagasTotaisEvento = parseInt(document.getElementById('event-capacity').value);
        
        // Validation
        if (tituloEvento.length < 3 || tituloEvento.length > 80) {
            showMessage('create-event-message', 'Título deve ter entre 3 e 80 caracteres', 'error');
            return;
        }
        
        if (descricaoEvento.length < 3 || descricaoEvento.length > 80) {
            showMessage('create-event-message', 'Descrição deve ter entre 3 e 80 caracteres', 'error');
            return;
        }
        
        if (!dataEvento || !horaEvento) {
            showMessage('create-event-message', 'Data e horário são obrigatórios', 'error');
            return;
        }
        
        // Check if date is in the future
        const selectedDate = new Date(dataEvento + 'T' + horaEvento);
        const now = new Date();
        
        if (selectedDate <= now) {
            showMessage('create-event-message', 'Data e horário devem ser no futuro', 'error');
            return;
        }
        
        if (!localEvento) {
            showMessage('create-event-message', 'Local é obrigatório', 'error');
            return;
        }
        
        if (vagasTotaisEvento < 100) {
            showMessage('create-event-message', 'Número mínimo de vagas é 100', 'error');
            return;
        }
        
        const eventoData = {
            tituloEvento,
            descricaoEvento,
            dataEvento,
            horaEvento,
            localEvento,
            vagasTotaisEvento,
            vagasDisponiveisEvento: vagasTotaisEvento
        };
        
        await createEvento(eventoData);
    });
});

// Global error handler
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection:', event.reason);
    hideLoading();
});

// Handle network errors
window.addEventListener('offline', function() {
    alert('Você está offline. Algumas funcionalidades podem não funcionar.');
});

window.addEventListener('online', function() {
    alert('Conexão restaurada!');
});

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    // ESC to close loading
    if (e.key === 'Escape') {
        hideLoading();
    }
    
    // Ctrl/Cmd + Enter to submit forms
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        const activeSection = document.querySelector('.section.active');
        if (activeSection) {
            const form = activeSection.querySelector('form');
            if (form) {
                form.dispatchEvent(new Event('submit', { cancelable: true }));
            }
        }
    }
});

// Auto-refresh events every 30 seconds when on events page
setInterval(() => {
    const eventosSection = document.getElementById('eventos-section');
    if (eventosSection && eventosSection.classList.contains('active')) {
        loadEventos();
    }
}, 30000);

// Add message container for eventos section if it doesn't exist
document.addEventListener('DOMContentLoaded', function() {
    const eventosSection = document.getElementById('eventos-section');
    if (eventosSection && !eventosSection.querySelector('#eventos-message')) {
        const messageDiv = document.createElement('div');
        messageDiv.id = 'eventos-message';
        messageDiv.className = 'message';
        eventosSection.querySelector('.section-header').after(messageDiv);
    }
    
    const inscricoesSection = document.getElementById('inscricoes-section');
    if (inscricoesSection && !inscricoesSection.querySelector('#inscricoes-message')) {
        const messageDiv = document.createElement('div');
        messageDiv.id = 'inscricoes-message';
        messageDiv.className = 'message';
        inscricoesSection.querySelector('.section-header').after(messageDiv);
    }
});