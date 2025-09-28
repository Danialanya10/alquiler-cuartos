// Configuración de la API
const API_BASE_URL = 'http://localhost:3000/api';

// Variables globales
let cuartos = [];
let inquilinos = [];

// Inicialización cuando el DOM está listo
document.addEventListener('DOMContentLoaded', function() {
    // Cargar datos desde la API
    cargarDatos();
    
    // Configurar event listeners
    document.getElementById('btn-admin').addEventListener('click', function() {
        mostrarLogin('admin');
    });
    
    document.getElementById('btn-inquilino').addEventListener('click', function() {
        mostrarLogin('inquilino');
    });
    
    document.getElementById('login-form').addEventListener('submit', function(e) {
        e.preventDefault();
        procesarLogin();
    });
    
    document.querySelector('.close').addEventListener('click', function() {
        cerrarModal();
    });
    
    // Cerrar modal al hacer clic fuera de él
    window.addEventListener('click', function(e) {
        const modal = document.getElementById('login-modal');
        if (e.target === modal) {
            cerrarModal();
        }
    });
});

// Función para hacer requests a la API
async function apiRequest(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error en la solicitud API:', error);
        throw error;
    }
}

// Cargar datos desde la API
async function cargarDatos() {
    try {
        // Cargar cuartos disponibles
        const cuartosData = await apiRequest('/cuartos');
        cuartos = cuartosData;
        
        // Mostrar cuartos disponibles
        mostrarCuartosDisponibles();
        
    } catch (error) {
        console.error('Error al cargar datos:', error);
        mostrarErrorCuartos();
    }
}

// Mostrar cuartos disponibles en la página principal
function mostrarCuartosDisponibles() {
    const loading = document.getElementById('loading-cuartos');
    const container = document.getElementById('cuartos-container');
    const errorDiv = document.getElementById('error-cuartos');
    
    // Ocultar loading y error
    loading.style.display = 'none';
    errorDiv.style.display = 'none';
    
    const cuartosDisponibles = cuartos.filter(cuarto => cuarto.estado === 'disponible');
    
    if (cuartosDisponibles.length === 0) {
        container.innerHTML = '<p class="no-cuartos">No hay cuartos disponibles en este momento.</p>';
        container.style.display = 'block';
        return;
    }
    
    container.innerHTML = cuartosDisponibles.map(cuarto => `
        <div class="cuarto-card">
            <div class="cuarto-img">
                <i class="fas fa-bed fa-3x"></i>
            </div>
            <div class="cuarto-info">
                <h3>Cuarto ${cuarto.numero}</h3>
                <p><i class="fas fa-expand-arrows-alt"></i> ${cuarto.tamano || '20 m²'}</p>
                <p><i class="fas fa-tag"></i> ${cuarto.caracteristicas || 'Baño compartido, Internet incluido'}</p>
                <div class="precio">S/ ${cuarto.precio} / mes</div>
                <span class="estado estado-disponible">Disponible</span>
            </div>
        </div>
    `).join('');
    
    container.style.display = 'grid';
}

// Mostrar error al cargar cuartos
function mostrarErrorCuartos() {
    const loading = document.getElementById('loading-cuartos');
    const container = document.getElementById('cuartos-container');
    const errorDiv = document.getElementById('error-cuartos');
    
    loading.style.display = 'none';
    container.style.display = 'none';
    errorDiv.style.display = 'block';
}

// Mostrar modal de login
function mostrarLogin(tipoUsuario) {
    const modal = document.getElementById('login-modal');
    const userTypeSelect = document.getElementById('user-type');
    
    if (tipoUsuario) {
        userTypeSelect.value = tipoUsuario;
    }
    
    modal.style.display = 'block';
}

// Cerrar modal de login
function cerrarModal() {
    const modal = document.getElementById('login-modal');
    modal.style.display = 'none';
}

// Procesar login contra la API
async function procesarLogin() {
    const userType = document.getElementById('user-type').value;
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    // Validaciones básicas
    if (!userType || !username || !password) {
        mostrarAlerta('Por favor, complete todos los campos.', 'error');
        return;
    }
    
    try {
        const loginData = await apiRequest('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                username: username,
                password: password,
                tipo: userType
            })
        });
        
        if (loginData.success) {
            // Guardar token en sessionStorage
            sessionStorage.setItem('authToken', loginData.token);
            sessionStorage.setItem('userType', userType);
            
            if (userType === 'admin') {
                window.location.href = 'admin/dashboard.html';
            } else if (userType === 'inquilino') {
                sessionStorage.setItem('inquilinoActual', JSON.stringify(loginData.inquilino));
                window.location.href = 'inquilino/panel.html';
            }
        } else {
            mostrarAlerta('Credenciales incorrectas.', 'error');
        }
        
    } catch (error) {
        console.error('Error en login:', error);
        mostrarAlerta('Error al conectar con el servidor. Intente más tarde.', 'error');
    }
}

// Función para mostrar alertas
function mostrarAlerta(mensaje, tipo = 'info') {
    // Crear elemento de alerta
    const alerta = document.createElement('div');
    alerta.className = `alerta alerta-${tipo}`;
    alerta.innerHTML = `
        <span>${mensaje}</span>
        <button class="alerta-cerrar">&times;</button>
    `;
    
    // Estilos para la alerta
    alerta.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: white;
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-width: 300px;
        max-width: 500px;
        animation: slideInRight 0.3s ease;
    `;
    
    // Colores según el tipo
    const colores = {
        error: '#f44336',
        success: '#4CAF50',
        warning: '#ff9800',
        info: '#2196F3'
    };
    
    alerta.style.backgroundColor = colores[tipo] || colores.info;
    
    // Botón para cerrar
    const btnCerrar = alerta.querySelector('.alerta-cerrar');
    btnCerrar.style.cssText = `
        background: none;
        border: none;
        color: white;
        font-size: 20px;
        cursor: pointer;
        margin-left: 10px;
    `;
    
    btnCerrar.addEventListener('click', () => {
        alerta.remove();
    });
    
    // Auto-eliminar después de 5 segundos
    setTimeout(() => {
        if (alerta.parentNode) {
            alerta.remove();
        }
    }, 5000);
    
    document.body.appendChild(alerta);
}