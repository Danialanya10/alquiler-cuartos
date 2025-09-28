// Configuración de la API
const API_BASE_URL = 'http://localhost:3000/api';

// Variables globales para el panel del inquilino
let cuartos = [];
let pagos = [];
let mensajes = [];
let notificaciones = [];
let inquilinoActual = null;

// Función para hacer requests autenticados
async function apiRequestAuth(endpoint, options = {}) {
    const token = sessionStorage.getItem('authToken');
    
    if (!token) {
        window.location.href = '../index.html';
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                ...options.headers
            },
            ...options
        });
        
        if (response.status === 401) {
            // Token inválido o expirado
            sessionStorage.removeItem('authToken');
            sessionStorage.removeItem('userType');
            sessionStorage.removeItem('inquilinoActual');
            window.location.href = '../index.html';
            return;
        }
        
        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error en la solicitud API:', error);
        throw error;
    }
}

// Verificar autenticación al cargar la página
function verificarAutenticacion() {
    const token = sessionStorage.getItem('authToken');
    const userType = sessionStorage.getItem('userType');
    
    if (!token || userType !== 'inquilino') {
        window.location.href = '../index.html';
        return false;
    }
    
    return true;
}

// Inicialización cuando el DOM está listo
document.addEventListener('DOMContentLoaded', function() {
    // Verificar autenticación
    if (!verificarAutenticacion()) {
        return;
    }
    
    // Obtener información del inquilino
    const inquilinoGuardado = sessionStorage.getItem('inquilinoActual');
    if (!inquilinoGuardado) {
        window.location.href = '../index.html';
        return;
    }
    
    inquilinoActual = JSON.parse(inquilinoGuardado);
    
    // Cargar datos desde la API
    cargarDatosInquilino();
    
    // Configurar interfaz
    configurarInterfaz();
    
    // Configurar navegación
    configurarNavegacionInquilino();
    
    // Configurar event listeners
    document.getElementById('btn-nuevo-mensaje').addEventListener('click', function() {
        document.getElementById('form-nuevo-mensaje').reset();
    });
    
    document.getElementById('form-nuevo-mensaje').addEventListener('submit', function(e) {
        e.preventDefault();
        enviarMensaje();
    });
    
    document.getElementById('filtro-estado-mis-pagos').addEventListener('change', function() {
        cargarMisPagos();
    });
    
    document.getElementById('btn-cerrar-modal').addEventListener('click', function() {
        document.getElementById('modal-confirmacion').style.display = 'none';
    });
    
    // Configurar cerrar modal al hacer clic fuera
    window.addEventListener('click', function(e) {
        const modal = document.getElementById('modal-confirmacion');
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
});

// Cargar datos para el panel del inquilino desde la API
async function cargarDatosInquilino() {
    try {
        // Cargar cuartos
        const cuartosData = await apiRequestAuth('/cuartos');
        cuartos = cuartosData;
        
        // Cargar pagos del inquilino actual
        const pagosData = await apiRequestAuth(`/pagos/inquilino/${inquilinoActual.id}`);
        pagos = pagosData;
        
        // Cargar mensajes del inquilino actual
        const mensajesData = await apiRequestAuth(`/mensajes/inquilino/${inquilinoActual.id}`);
        mensajes = mensajesData;
        
        // Generar notificaciones
        notificaciones = await generarNotificacionesInquilino();
        
        // Cargar datos iniciales
        cargarResumen();
        
    } catch (error) {
        console.error('Error al cargar datos del inquilino:', error);
        mostrarAlerta('Error al cargar los datos. Intente recargar la página.', 'error');
    }
}

// Generar notificaciones para el inquilino actual
async function generarNotificacionesInquilino() {
    const notificaciones = [];
    const hoy = new Date();
    
    // Filtrar pagos pendientes del inquilino actual
    const misPagosPendientes = pagos.filter(pago => pago.estado === 'pendiente');
    
    for (const pago of misPagosPendientes) {
        const fechaVencimiento = new Date(pago.fecha_vencimiento);
        const diffTime = fechaVencimiento - hoy;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays <= 3 && diffDays >= 0) {
            notificaciones.push({
                id: notificaciones.length + 1,
                tipo: 'pago',
                titulo: `Pago próximo a vencer - ${pago.tipo}`,
                contenido: `El pago de ${pago.tipo} (S/ ${pago.monto}) vence en ${diffDays} día(s)`,
                fecha: hoy.toISOString().split('T')[0],
                leida: false
            });
        }
    }
    
    return notificaciones;
}

// Configurar interfaz con los datos del inquilino
function configurarInterfaz() {
    // Mostrar nombre del inquilino
    document.getElementById('nombre-inquilino').textContent = inquilinoActual.nombre;
    
    // Configurar avatar con la primera letra del nombre
    const avatar = document.querySelector('.avatar');
    avatar.textContent = inquilinoActual.nombre.charAt(0).toUpperCase();
}

// Configurar navegación para el panel del inquilino
function configurarNavegacionInquilino() {
    const navLinks = document.querySelectorAll('.user-nav-link');
    
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Remover clase active de todos los enlaces
            navLinks.forEach(l => l.classList.remove('active'));
            
            // Agregar clase active al enlace clickeado
            this.classList.add('active');
            
            // Ocultar todas las secciones
            const sections = document.querySelectorAll('.user-section');
            sections.forEach(section => section.classList.remove('active'));
            
            // Mostrar la sección correspondiente
            const sectionId = this.getAttribute('data-section') + '-section';
            document.getElementById(sectionId).classList.add('active');
            
            // Cargar datos específicos de la sección
            cargarSeccionInquilino(this.getAttribute('data-section'));
        });
    });
}

// Cargar datos específicos de una sección
function cargarSeccionInquilino(seccion) {
    switch(seccion) {
        case 'resumen':
            cargarResumen();
            break;
        case 'pagos':
            cargarMisPagos();
            break;
        case 'mensajes':
            cargarMisMensajes();
            break;
        case 'notificaciones':
            cargarMisNotificaciones();
            break;
    }
}

// Cargar resumen del inquilino
function cargarResumen() {
    // Cargar información del cuarto
    cargarInfoCuarto();
    
    // Cargar pagos pendientes
    cargarPagosPendientesResumen();
    
    // Cargar próximos vencimientos
    cargarProximosVencimientosInquilino();
}

// Cargar información del cuarto del inquilino
function cargarInfoCuarto() {
    const container = document.getElementById('info-cuarto');
    const cuarto = cuartos.find(c => c.id === inquilinoActual.cuarto_id);
    
    if (!cuarto) {
        container.innerHTML = '<p>No se encontró información del cuarto.</p>';
        return;
    }
    
    container.innerHTML = `
        <p><strong>Cuarto:</strong> ${cuarto.numero}</p>
        <p><strong>Precio:</strong> S/ ${cuarto.precio} / mes</p>
        <p><strong>Tamaño:</strong> ${cuarto.tamano || 'No especificado'}</p>
        <p><strong>Características:</strong> ${cuarto.caracteristicas || 'No especificadas'}</p>
    `;
}

// Cargar pagos pendientes en el resumen
function cargarPagosPendientesResumen() {
    const container = document.getElementById('pagos-pendientes-resumen');
    const misPagosPendientes = pagos.filter(pago => pago.estado === 'pendiente');
    
    if (misPagosPendientes.length === 0) {
        container.innerHTML = '<p>No tienes pagos pendientes.</p>';
        return;
    }
    
    const totalPendiente = misPagosPendientes.reduce((total, pago) => total + pago.monto, 0);
    
    container.innerHTML = `
        <p><strong>Cantidad:</strong> ${misPagosPendientes.length} pagos</p>
        <p><strong>Total pendiente:</strong> S/ ${totalPendiente}</p>
    `;
}

// Cargar próximos vencimientos para el inquilino
function cargarProximosVencimientosInquilino() {
    const container = document.getElementById('lista-vencimientos');
    const hoy = new Date();
    
    // Filtrar pagos pendientes del inquilino con vencimiento en los próximos 7 días
    const vencimientosProximos = pagos
        .filter(pago => pago.estado === 'pendiente')
        .filter(pago => {
            const fechaVencimiento = new Date(pago.fecha_vencimiento);
            const diffTime = fechaVencimiento - hoy;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            return diffDays <= 7 && diffDays >= 0;
        })
        .sort((a, b) => new Date(a.fecha_vencimiento) - new Date(b.fecha_vencimiento));
    
    if (vencimientosProximos.length === 0) {
        container.innerHTML = '<p>No hay vencimientos próximos.</p>';
        return;
    }
    
    container.innerHTML = vencimientosProximos.map(pago => {
        const fechaVencimiento = new Date(pago.fecha_vencimiento);
        const diffTime = fechaVencimiento - hoy;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        return `
            <div class="vencimiento-item">
                <div class="vencimiento-info">
                    <h4>${pago.descripcion || pago.tipo}</h4>
                    <p>Vence en ${diffDays} día(s)</p>
                </div>
                <span class="fecha">${fechaVencimiento.toLocaleDateString()}</span>
            </div>
        `;
    }).join('');
}

// Cargar pagos del inquilino
function cargarMisPagos() {
    const container = document.getElementById('lista-mis-pagos');
    const estadoFiltro = document.getElementById('filtro-estado-mis-pagos').value;
    
    let misPagos = pagos;
    
    if (estadoFiltro !== 'todos') {
        misPagos = misPagos.filter(pago => pago.estado === estadoFiltro);
    }
    
    if (misPagos.length === 0) {
        container.innerHTML = '<p class="no-pagos">No hay pagos que mostrar.</p>';
        return;
    }
    
    container.innerHTML = misPagos.map(pago => {
        const fechaVencimiento = new Date(pago.fecha_vencimiento);
        const hoy = new Date();
        const diffTime = fechaVencimiento - hoy;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        let estadoClase = pago.estado === 'pendiente' ? 'estado-pendiente' : 'estado-pagado';
        let estadoTexto = pago.estado === 'pendiente' ? 'Pendiente' : 'Pagado';
        
        // Resaltar pagos próximos a vencer
        if (pago.estado === 'pendiente' && diffDays <= 3) {
            estadoClase = 'estado-pendiente destacado';
            estadoTexto += ` (Vence en ${diffDays} día${diffDays !== 1 ? 's' : ''})`;
        }
        
        return `
            <div class="pago-item">
                <div class="pago-info">
                    <h4>${pago.descripcion || pago.tipo}</h4>
                    <p>Vence: ${fechaVencimiento.toLocaleDateString()}</p>
                </div>
                <div class="pago-details">
                    <span class="pago-monto">S/ ${pago.monto}</span>
                    <span class="pago-estado ${estadoClase}">${estadoTexto}</span>
                </div>
            </div>
        `;
    }).join('');
}

// Cargar mensajes del inquilino
function cargarMisMensajes() {
    const container = document.getElementById('lista-mis-mensajes');
    
    if (mensajes.length === 0) {
        container.innerHTML = '<p class="no-mensajes">No has enviado mensajes aún.</p>';
        return;
    }
    
    // Ordenar mensajes por fecha (más recientes primero)
    mensajes.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    
    container.innerHTML = mensajes.map(mensaje => {
        const fecha = new Date(mensaje.fecha);
        
        return `
            <div class="mensaje-item" data-mensaje-id="${mensaje.id}">
                <div class="mensaje-header">
                    <span class="mensaje-asunto">${mensaje.asunto}</span>
                    <span class="mensaje-fecha">${fecha.toLocaleDateString()}</span>
                </div>
                <div class="mensaje-preview">${mensaje.contenido.substring(0, 100)}...</div>
            </div>
        `;
    }).join('');
    
    // Configurar event listeners para los mensajes
    const messageItems = document.querySelectorAll('.mensaje-item');
    messageItems.forEach(item => {
        item.addEventListener('click', function() {
            // Remover clase active de todos los mensajes
            messageItems.forEach(i => i.classList.remove('active'));
            
            // Agregar clase active al mensaje clickeado
            this.classList.add('active');
            
            // Mostrar mensaje completo
            const mensajeId = this.getAttribute('data-mensaje-id');
            const mensaje = mensajes.find(m => m.id === parseInt(mensajeId));
            
            alert(`Mensaje completo:\n\nAsunto: ${mensaje.asunto}\n\nContenido: ${mensaje.contenido}\n\nFecha: ${new Date(mensaje.fecha).toLocaleDateString()}`);
        });
    });
}

// Cargar notificaciones del inquilino
function cargarMisNotificaciones() {
    const container = document.getElementById('lista-mis-notificaciones');
    
    if (notificaciones.length === 0) {
        container.innerHTML = '<p class="no-notificaciones">No tienes notificaciones.</p>';
        return;
    }
    
    // Ordenar notificaciones por fecha (más recientes primero)
    notificaciones.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    
    container.innerHTML = notificaciones.map(notificacion => {
        const fecha = new Date(notificacion.fecha);
        
        return `
            <div class="notificacion-item ${notificacion.leida ? '' : 'no-leida'}">
                <div class="notificacion-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <div class="notificacion-content">
                    <div class="notificacion-titulo">${notificacion.titulo}</div>
                    <p>${notificacion.contenido}</p>
                    <div class="notificacion-fecha">${fecha.toLocaleDateString()}</div>
                </div>
            </div>
        `;
    }).join('');
    
    // Marcar notificaciones como leídas
    notificaciones.forEach(notificacion => {
        notificacion.leida = true;
    });
}

// Enviar mensaje al dueño contra la API
async function enviarMensaje() {
    const asunto = document.getElementById('asunto-mensaje').value;
    const contenido = document.getElementById('contenido-mensaje').value;
    
    if (!asunto || !contenido) {
        mostrarAlerta('Por favor, completa todos los campos del mensaje.', 'warning');
        return;
    }
    
    try {
        const nuevoMensaje = {
            inquilino_id: inquilinoActual.id,
            asunto: asunto,
            contenido: contenido
        };
        
        await apiRequestAuth('/mensajes', {
            method: 'POST',
            body: JSON.stringify(nuevoMensaje)
        });
        
        // Mostrar confirmación
        document.getElementById('modal-confirmacion').style.display = 'block';
        
        // Limpiar formulario
        document.getElementById('form-nuevo-mensaje').reset();
        
        // Recargar mensajes
        const mensajesData = await apiRequestAuth(`/mensajes/inquilino/${inquilinoActual.id}`);
        mensajes = mensajesData;
        cargarMisMensajes();
        
    } catch (error) {
        console.error('Error al enviar mensaje:', error);
        mostrarAlerta('Error al enviar el mensaje. Intente nuevamente.', 'error');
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