// Configuración de la API
const API_BASE_URL = 'http://localhost:3000/api';

// Variables globales para el panel de administración
let cuartos = [];
let inquilinos = [];
let pagos = [];
let mensajes = [];
let notificaciones = [];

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
    
    if (!token || userType !== 'admin') {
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
    
    // Cargar datos desde la API
    cargarDatosAdmin();
    
    // Configurar navegación
    configurarNavegacion();
    
    // Configurar event listeners para botones
    document.getElementById('btn-agregar-cuarto').addEventListener('click', function() {
        mostrarModalCuarto();
    });
    
    document.getElementById('btn-agregar-inquilino').addEventListener('click', function() {
        mostrarModalInquilino();
    });
    
    // Configurar formularios
    document.getElementById('form-cuarto').addEventListener('submit', function(e) {
        e.preventDefault();
        guardarCuarto();
    });
    
    document.getElementById('form-inquilino').addEventListener('submit', function(e) {
        e.preventDefault();
        guardarInquilino();
    });
    
    // Configurar botones de cancelar
    document.getElementById('btn-cancelar-cuarto').addEventListener('click', function() {
        cerrarModal('modal-cuarto');
    });
    
    document.getElementById('btn-cancelar-inquilino').addEventListener('click', function() {
        cerrarModal('modal-inquilino');
    });
    
    // Configurar filtros
    document.getElementById('filtro-estado-pagos').addEventListener('change', function() {
        filtrarPagos();
    });
    
    document.getElementById('filtro-tipo-pagos').addEventListener('change', function() {
        filtrarPagos();
    });
    
    // Configurar event listeners para cerrar modales
    configurarCerrarModales();
});

// Cargar datos para el panel de administración desde la API
async function cargarDatosAdmin() {
    try {
        // Cargar cuartos
        const cuartosData = await apiRequestAuth('/cuartos');
        cuartos = cuartosData;
        
        // Cargar inquilinos
        const inquilinosData = await apiRequestAuth('/inquilinos');
        inquilinos = inquilinosData;
        
        // Cargar pagos
        const pagosData = await apiRequestAuth('/pagos');
        pagos = pagosData;
        
        // Cargar mensajes
        const mensajesData = await apiRequestAuth('/mensajes');
        mensajes = mensajesData;
        
        // Generar notificaciones
        notificaciones = await generarNotificaciones();
        
        // Cargar datos iniciales en el dashboard
        cargarDashboard();
        
    } catch (error) {
        console.error('Error al cargar datos del admin:', error);
        mostrarAlerta('Error al cargar los datos. Intente recargar la página.', 'error');
    }
}

// Generar notificaciones basadas en pagos próximos a vencer
async function generarNotificaciones() {
    const notificaciones = [];
    const hoy = new Date();
    
    // Filtrar pagos pendientes
    const pagosPendientes = pagos.filter(pago => pago.estado === 'pendiente');
    
    for (const pago of pagosPendientes) {
        const fechaVencimiento = new Date(pago.fecha_vencimiento);
        const diffTime = fechaVencimiento - hoy;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays <= 3 && diffDays >= 0) {
            // Obtener información del inquilino
            const inquilino = inquilinos.find(i => i.id === pago.inquilino_id);
            
            notificaciones.push({
                id: notificaciones.length + 1,
                tipo: 'pago',
                titulo: `Pago próximo a vencer - ${inquilino ? inquilino.nombre : 'Inquilino'}`,
                contenido: `El pago de ${pago.tipo} (S/ ${pago.monto}) vence en ${diffDays} día(s)`,
                fecha: hoy.toISOString().split('T')[0],
                leida: false
            });
        }
    }
    
    return notificaciones;
}

// Configurar navegación entre secciones
function configurarNavegacion() {
    const navLinks = document.querySelectorAll('.nav-link');
    
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Remover clase active de todos los enlaces
            navLinks.forEach(l => l.classList.remove('active'));
            
            // Agregar clase active al enlace clickeado
            this.classList.add('active');
            
            // Ocultar todas las secciones
            const sections = document.querySelectorAll('.section');
            sections.forEach(section => section.classList.remove('active'));
            
            // Mostrar la sección correspondiente
            const sectionId = this.getAttribute('data-section') + '-section';
            document.getElementById(sectionId).classList.add('active');
            
            // Actualizar título de la sección
            document.getElementById('section-title').textContent = this.textContent.trim();
            
            // Cargar datos específicos de la sección
            cargarSeccion(this.getAttribute('data-section'));
        });
    });
}

// Cargar datos específicos de una sección
function cargarSeccion(seccion) {
    switch(seccion) {
        case 'dashboard':
            cargarDashboard();
            break;
        case 'cuartos':
            cargarTablaCuartos();
            break;
        case 'inquilinos':
            cargarTablaInquilinos();
            break;
        case 'pagos':
            cargarTablaPagos();
            break;
        case 'mensajes':
            cargarMensajes();
            break;
        case 'notificaciones':
            cargarNotificaciones();
            break;
    }
}

// Cargar datos del dashboard
function cargarDashboard() {
    // Actualizar estadísticas
    document.getElementById('total-cuartos').textContent = cuartos.length;
    document.getElementById('total-inquilinos').textContent = inquilinos.length;
    
    // Calcular ingresos mensuales (suma de alquileres de cuartos ocupados)
    const ingresosMensuales = cuartos
        .filter(cuarto => cuarto.estado === 'ocupado')
        .reduce((total, cuarto) => total + cuarto.precio, 0);
    
    document.getElementById('ingresos-mensuales').textContent = `S/ ${ingresosMensuales}`;
    
    // Contar pagos pendientes
    const pagosPendientes = pagos.filter(pago => pago.estado === 'pendiente').length;
    document.getElementById('pagos-pendientes').textContent = pagosPendientes;
    
    // Cargar próximos vencimientos
    cargarProximosVencimientos();
    
    // Cargar gráfico de estado de cuartos
    cargarEstadoCuartos();
}

// Cargar próximos vencimientos en el dashboard
function cargarProximosVencimientos() {
    const container = document.getElementById('proximos-vencimientos');
    const hoy = new Date();
    
    // Filtrar pagos pendientes con vencimiento en los próximos 7 días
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
        const inquilino = inquilinos.find(i => i.id === pago.inquilino_id);
        const fechaVencimiento = new Date(pago.fecha_vencimiento);
        const diffTime = fechaVencimiento - hoy;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        return `
            <div class="vencimiento-item">
                <div class="vencimiento-info">
                    <h4>${pago.tipo} - ${inquilino ? inquilino.nombre : 'Inquilino'}</h4>
                    <p>S/ ${pago.monto} - Vence en ${diffDays} día(s)</p>
                </div>
                <span class="fecha">${fechaVencimiento.toLocaleDateString()}</span>
            </div>
        `;
    }).join('');
}

// Cargar gráfico de estado de cuartos (simulado)
function cargarEstadoCuartos() {
    const container = document.getElementById('estado-cuartos-chart');
    
    const cuartosDisponibles = cuartos.filter(c => c.estado === 'disponible').length;
    const cuartosOcupados = cuartos.filter(c => c.estado === 'ocupado').length;
    
    container.innerHTML = `
        <div class="chart-container">
            <div class="chart-bar">
                <div class="bar-label">Disponibles (${cuartosDisponibles})</div>
                <div class="bar">
                    <div class="bar-fill disponible" style="width: ${(cuartosDisponibles / cuartos.length) * 100}%"></div>
                </div>
            </div>
            <div class="chart-bar">
                <div class="bar-label">Ocupados (${cuartosOcupados})</div>
                <div class="bar">
                    <div class="bar-fill ocupado" style="width: ${(cuartosOcupados / cuartos.length) * 100}%"></div>
                </div>
            </div>
        </div>
        
        <style>
            .bar {
                width: 100%;
                height: 20px;
                background-color: #f0f0f0;
                border-radius: 10px;
                overflow: hidden;
                margin-top: 5px;
            }
            .bar-fill {
                height: 100%;
                transition: width 0.5s ease;
            }
            .disponible { background-color: var(--success-color); }
            .ocupado { background-color: var(--primary-color); }
            .bar-label {
                font-size: 0.9rem;
                margin-bottom: 5px;
            }
        </style>
    `;
}

// Cargar tabla de cuartos
function cargarTablaCuartos() {
    const tbody = document.getElementById('tabla-cuartos');
    
    tbody.innerHTML = cuartos.map(cuarto => {
        const inquilino = inquilinos.find(i => i.cuarto_id === cuarto.id);
        return `
            <tr>
                <td>${cuarto.numero}</td>
                <td>S/ ${cuarto.precio}</td>
                <td><span class="estado estado-${cuarto.estado}">${cuarto.estado}</span></td>
                <td>${inquilino ? inquilino.nombre : '--'}</td>
                <td class="acciones">
                    <button class="btn-icon btn-edit" onclick="editarCuarto(${cuarto.id})"><i class="fas fa-edit"></i></button>
                    <button class="btn-icon btn-delete" onclick="eliminarCuarto(${cuarto.id})"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

// Cargar tabla de inquilinos
function cargarTablaInquilinos() {
    const tbody = document.getElementById('tabla-inquilinos');
    
    tbody.innerHTML = inquilinos.map(inquilino => {
        const cuarto = cuartos.find(c => c.id === inquilino.cuarto_id);
        return `
            <tr>
                <td>${inquilino.nombre}</td>
                <td>${inquilino.dni}</td>
                <td>${inquilino.telefono}</td>
                <td>${cuarto ? `Cuarto ${cuarto.numero}` : '--'}</td>
                <td>${inquilino.fecha_ingreso}</td>
                <td class="acciones">
                    <button class="btn-icon btn-edit" onclick="editarInquilino(${inquilino.id})"><i class="fas fa-edit"></i></button>
                    <button class="btn-icon btn-delete" onclick="eliminarInquilino(${inquilino.id})"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

// Cargar tabla de pagos
function cargarTablaPagos() {
    filtrarPagos();
}

// Filtrar pagos según los criterios seleccionados
function filtrarPagos() {
    const estadoFiltro = document.getElementById('filtro-estado-pagos').value;
    const tipoFiltro = document.getElementById('filtro-tipo-pagos').value;
    
    let pagosFiltrados = pagos;
    
    if (estadoFiltro !== 'todos') {
        pagosFiltrados = pagosFiltrados.filter(pago => pago.estado === estadoFiltro);
    }
    
    if (tipoFiltro !== 'todos') {
        pagosFiltrados = pagosFiltrados.filter(pago => pago.tipo === tipoFiltro);
    }
    
    const tbody = document.getElementById('tabla-pagos');
    
    tbody.innerHTML = pagosFiltrados.map(pago => {
        const inquilino = inquilinos.find(i => i.id === pago.inquilino_id);
        const fechaVencimiento = new Date(pago.fecha_vencimiento);
        
        return `
            <tr>
                <td>${inquilino ? inquilino.nombre : '--'}</td>
                <td>${pago.tipo}</td>
                <td>S/ ${pago.monto}</td>
                <td>${fechaVencimiento.toLocaleDateString()}</td>
                <td><span class="estado estado-${pago.estado}">${pago.estado}</span></td>
                <td class="acciones">
                    ${pago.estado === 'pendiente' ? 
                        `<button class="btn-icon btn-edit" onclick="marcarPagoComoPagado(${pago.id})"><i class="fas fa-check"></i> Pagado</button>` : 
                        '<span class="estado estado-pagado">Pagado</span>'
                    }
                </td>
            </tr>
        `;
    }).join('');
}

// Cargar mensajes
function cargarMensajes() {
    const container = document.getElementById('lista-mensajes');
    
    container.innerHTML = mensajes.map(mensaje => {
        const inquilino = inquilinos.find(i => i.id === mensaje.inquilino_id);
        const fecha = new Date(mensaje.fecha);
        
        return `
            <div class="message-item" data-mensaje-id="${mensaje.id}">
                <div class="message-header">
                    <span class="message-sender">${inquilino ? inquilino.nombre : 'Inquilino'}</span>
                    <span class="message-date">${fecha.toLocaleDateString()}</span>
                </div>
                <div class="message-preview">${mensaje.asunto}</div>
            </div>
        `;
    }).join('');
    
    // Configurar event listeners para los mensajes
    const messageItems = document.querySelectorAll('.message-item');
    messageItems.forEach(item => {
        item.addEventListener('click', function() {
            // Remover clase active de todos los mensajes
            messageItems.forEach(i => i.classList.remove('active'));
            
            // Agregar clase active al mensaje clickeado
            this.classList.add('active');
            
            // Mostrar detalle del mensaje
            const mensajeId = this.getAttribute('data-mensaje-id');
            mostrarDetalleMensaje(mensajeId);
        });
    });
}

// Mostrar detalle de un mensaje
function mostrarDetalleMensaje(mensajeId) {
    const mensaje = mensajes.find(m => m.id === parseInt(mensajeId));
    const inquilino = inquilinos.find(i => i.id === mensaje.inquilino_id);
    const fecha = new Date(mensaje.fecha);
    
    const container = document.getElementById('detalle-mensaje');
    
    container.innerHTML = `
        <div class="message-detail-header">
            <h3>${mensaje.asunto}</h3>
            <div class="message-meta">
                <span><strong>De:</strong> ${inquilino ? inquilino.nombre : 'Inquilino'}</span>
                <span><strong>Fecha:</strong> ${fecha.toLocaleDateString()}</span>
            </div>
        </div>
        <div class="message-content">
            <p>${mensaje.contenido}</p>
        </div>
        <div class="message-actions">
            <button class="btn btn-primary" onclick="responderMensaje(${mensaje.id})"><i class="fas fa-reply"></i> Responder</button>
        </div>
    `;
    
    // Marcar mensaje como leído
    mensaje.leido = true;
}

// Responder mensaje
function responderMensaje(mensajeId) {
    const mensaje = mensajes.find(m => m.id === mensajeId);
    const inquilino = inquilinos.find(i => i.id === mensaje.inquilino_id);
    
    alert(`Función de respuesta para ${inquilino ? inquilino.nombre : 'el inquilino'}.\n\nEn una implementación completa, aquí se abriría un formulario para responder el mensaje.`);
}

// Cargar notificaciones
function cargarNotificaciones() {
    const container = document.getElementById('lista-notificaciones');
    
    if (notificaciones.length === 0) {
        container.innerHTML = '<p class="no-notifications">No hay notificaciones.</p>';
        return;
    }
    
    container.innerHTML = notificaciones.map(notificacion => {
        const fecha = new Date(notificacion.fecha);
        
        return `
            <div class="notification-item ${notificacion.leida ? '' : 'unread'}">
                <div class="notification-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <div class="notification-content">
                    <div class="notification-title">${notificacion.titulo}</div>
                    <p>${notificacion.contenido}</p>
                    <div class="notification-date">${fecha.toLocaleDateString()}</div>
                </div>
            </div>
        `;
    }).join('');
}

// Mostrar modal para agregar/editar cuarto
function mostrarModalCuarto(cuartoId = null) {
    const modal = document.getElementById('modal-cuarto');
    const titulo = document.getElementById('modal-cuarto-titulo');
    const form = document.getElementById('form-cuarto');
    
    if (cuartoId) {
        // Modo edición
        titulo.textContent = 'Editar Cuarto';
        const cuarto = cuartos.find(c => c.id === cuartoId);
        
        document.getElementById('cuarto-id').value = cuarto.id;
        document.getElementById('numero-cuarto').value = cuarto.numero;
        document.getElementById('precio-cuarto').value = cuarto.precio;
        document.getElementById('estado-cuarto').value = cuarto.estado;
        document.getElementById('tamano-cuarto').value = cuarto.tamano || '';
        document.getElementById('caracteristicas-cuarto').value = cuarto.caracteristicas || '';
    } else {
        // Modo agregar
        titulo.textContent = 'Agregar Cuarto';
        form.reset();
        document.getElementById('cuarto-id').value = '';
    }
    
    modal.style.display = 'block';
}

// Mostrar modal para agregar/editar inquilino
function mostrarModalInquilino(inquilinoId = null) {
    const modal = document.getElementById('modal-inquilino');
    const titulo = document.getElementById('modal-inquilino-titulo');
    const form = document.getElementById('form-inquilino');
    const selectCuartos = document.getElementById('cuarto-inquilino');
    
    // Cargar opciones de cuartos disponibles
    selectCuartos.innerHTML = '<option value="">Seleccionar cuarto</option>';
    cuartos.filter(c => c.estado === 'disponible').forEach(cuarto => {
        selectCuartos.innerHTML += `<option value="${cuarto.id}">Cuarto ${cuarto.numero} - S/ ${cuarto.precio}</option>`;
    });
    
    if (inquilinoId) {
        // Modo edición
        titulo.textContent = 'Editar Inquilino';
        const inquilino = inquilinos.find(i => i.id === inquilinoId);
        
        document.getElementById('inquilino-id').value = inquilino.id;
        document.getElementById('nombre-inquilino').value = inquilino.nombre;
        document.getElementById('dni-inquilino').value = inquilino.dni;
        document.getElementById('telefono-inquilino').value = inquilino.telefono;
        document.getElementById('email-inquilino').value = inquilino.email || '';
        document.getElementById('cuarto-inquilino').value = inquilino.cuarto_id;
        document.getElementById('fecha-ingreso').value = inquilino.fecha_ingreso;
    } else {
        // Modo agregar
        titulo.textContent = 'Registrar Inquilino';
        form.reset();
        document.getElementById('inquilino-id').value = '';
        document.getElementById('fecha-ingreso').value = new Date().toISOString().split('T')[0];
    }
    
    modal.style.display = 'block';
}

// Guardar cuarto (agregar o editar) contra la API
async function guardarCuarto() {
    const form = document.getElementById('form-cuarto');
    const cuartoId = document.getElementById('cuarto-id').value;
    
    const cuartoData = {
        numero: document.getElementById('numero-cuarto').value,
        precio: parseInt(document.getElementById('precio-cuarto').value),
        estado: document.getElementById('estado-cuarto').value,
        tamano: document.getElementById('tamano-cuarto').value,
        caracteristicas: document.getElementById('caracteristicas-cuarto').value
    };
    
    try {
        if (cuartoId) {
            // Editar cuarto existente
            await apiRequestAuth(`/cuartos/${cuartoId}`, {
                method: 'PUT',
                body: JSON.stringify(cuartoData)
            });
            
            mostrarAlerta('Cuarto actualizado correctamente.', 'success');
        } else {
            // Agregar nuevo cuarto
            await apiRequestAuth('/cuartos', {
                method: 'POST',
                body: JSON.stringify(cuartoData)
            });
            
            mostrarAlerta('Cuarto agregado correctamente.', 'success');
        }
        
        cerrarModal('modal-cuarto');
        
        // Recargar datos
        await cargarDatosAdmin();
        
    } catch (error) {
        console.error('Error al guardar cuarto:', error);
        mostrarAlerta('Error al guardar el cuarto. Intente nuevamente.', 'error');
    }
}

// Guardar inquilino (agregar o editar) contra la API
async function guardarInquilino() {
    const inquilinoId = document.getElementById('inquilino-id').value;
    const cuartoId = parseInt(document.getElementById('cuarto-inquilino').value);
    
    const inquilinoData = {
        nombre: document.getElementById('nombre-inquilino').value,
        dni: document.getElementById('dni-inquilino').value,
        telefono: document.getElementById('telefono-inquilino').value,
        email: document.getElementById('email-inquilino').value,
        cuarto_id: cuartoId,
        fecha_ingreso: document.getElementById('fecha-ingreso').value
    };
    
    try {
        if (inquilinoId) {
            // Editar inquilino existente
            await apiRequestAuth(`/inquilinos/${inquilinoId}`, {
                method: 'PUT',
                body: JSON.stringify(inquilinoData)
            });
            
            mostrarAlerta('Inquilino actualizado correctamente.', 'success');
        } else {
            // Agregar nuevo inquilino
            await apiRequestAuth('/inquilinos', {
                method: 'POST',
                body: JSON.stringify(inquilinoData)
            });
            
            // Actualizar estado del cuarto a ocupado
            await apiRequestAuth(`/cuartos/${cuartoId}`, {
                method: 'PUT',
                body: JSON.stringify({ estado: 'ocupado' })
            });
            
            mostrarAlerta('Inquilino registrado correctamente.', 'success');
        }
        
        cerrarModal('modal-inquilino');
        
        // Recargar datos
        await cargarDatosAdmin();
        
    } catch (error) {
        console.error('Error al guardar inquilino:', error);
        mostrarAlerta('Error al guardar el inquilino. Intente nuevamente.', 'error');
    }
}

// Editar cuarto
function editarCuarto(id) {
    mostrarModalCuarto(id);
}

// Eliminar cuarto contra la API
async function eliminarCuarto(id) {
    if (!confirm('¿Está seguro de que desea eliminar este cuarto?')) {
        return;
    }
    
    try {
        // Verificar si el cuarto está ocupado
        const cuarto = cuartos.find(c => c.id === id);
        if (cuarto.estado === 'ocupado') {
            mostrarAlerta('No se puede eliminar un cuarto que está ocupado.', 'warning');
            return;
        }
        
        await apiRequestAuth(`/cuartos/${id}`, {
            method: 'DELETE'
        });
        
        mostrarAlerta('Cuarto eliminado correctamente.', 'success');
        
        // Recargar datos
        await cargarDatosAdmin();
        
    } catch (error) {
        console.error('Error al eliminar cuarto:', error);
        mostrarAlerta('Error al eliminar el cuarto. Intente nuevamente.', 'error');
    }
}

// Editar inquilino
function editarInquilino(id) {
    mostrarModalInquilino(id);
}

// Eliminar inquilino contra la API
async function eliminarInquilino(id) {
    if (!confirm('¿Está seguro de que desea eliminar este inquilino?')) {
        return;
    }
    
    try {
        const inquilino = inquilinos.find(i => i.id === id);
        
        // Eliminar inquilino
        await apiRequestAuth(`/inquilinos/${id}`, {
            method: 'DELETE'
        });
        
        // Liberar el cuarto asociado
        if (inquilino.cuarto_id) {
            await apiRequestAuth(`/cuartos/${inquilino.cuarto_id}`, {
                method: 'PUT',
                body: JSON.stringify({ estado: 'disponible' })
            });
        }
        
        mostrarAlerta('Inquilino eliminado correctamente.', 'success');
        
        // Recargar datos
        await cargarDatosAdmin();
        
    } catch (error) {
        console.error('Error al eliminar inquilino:', error);
        mostrarAlerta('Error al eliminar el inquilino. Intente nuevamente.', 'error');
    }
}

// Marcar pago como pagado contra la API
async function marcarPagoComoPagado(id) {
    try {
        await apiRequestAuth(`/pagos/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ estado: 'pagado' })
        });
        
        mostrarAlerta('Pago marcado como pagado.', 'success');
        
        // Recargar datos
        await cargarDatosAdmin();
        
    } catch (error) {
        console.error('Error al marcar pago como pagado:', error);
        mostrarAlerta('Error al actualizar el pago. Intente nuevamente.', 'error');
    }
}

// Cerrar modal
function cerrarModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// Configurar event listeners para cerrar modales
function configurarCerrarModales() {
    // Cerrar modales al hacer clic en la X
    document.querySelectorAll('.modal .close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            this.closest('.modal').style.display = 'none';
        });
    });
    
    // Cerrar modales al hacer clic fuera de ellos
    window.addEventListener('click', function(e) {
        document.querySelectorAll('.modal').forEach(modal => {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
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