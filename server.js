const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'tu_clave_secreta_aqui'; // En producción usa variable de entorno

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Datos simulados (en producción sería una base de datos real)
let cuartos = [
    { 
        id: 1, 
        numero: "101", 
        precio: 350, 
        estado: "disponible",
        tamano: "20 m²",
        caracteristicas: "Baño compartido, Internet incluido"
    },
    { 
        id: 2, 
        numero: "102", 
        precio: 400, 
        estado: "ocupado",
        tamano: "25 m²",
        caracteristicas: "Baño privado, Internet incluido"
    },
    { 
        id: 3, 
        numero: "103", 
        precio: 380, 
        estado: "disponible",
        tamano: "22 m²",
        caracteristicas: "Baño compartido, Internet incluido, Balcón"
    }
];

let inquilinos = [
    { 
        id: 1, 
        nombre: "Carlos", 
        cuarto_id: 2, 
        dni: "12345678", 
        telefono: "987654321",
        email: "carlos@example.com",
        fecha_ingreso: "2025-01-15",
        username: "carlos",
        password: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi" // password
    }
];

let pagos = [
    { 
        id: 1, 
        inquilino_id: 1, 
        tipo: "alquiler", 
        monto: 400, 
        fecha_vencimiento: "2025-10-05", 
        estado: "pendiente",
        descripcion: "Alquiler octubre 2025"
    },
    { 
        id: 2, 
        inquilino_id: 1, 
        tipo: "luz", 
        monto: 50, 
        fecha_vencimiento: "2025-10-07", 
        estado: "pendiente",
        descripcion: "Servicio de luz septiembre 2025"
    }
];

let mensajes = [
    {
        id: 1,
        inquilino_id: 1,
        asunto: "Problema con la ducha",
        contenido: "Hola, la ducha del baño compartido tiene poca presión de agua. ¿Podría revisarla?",
        fecha: "2025-09-28",
        leido: false
    }
];

// Usuario administrador
const adminUser = {
    id: 1,
    username: "admin",
    password: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi", // admin123
    tipo: "admin"
};

// Middleware de autenticación
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Token de acceso requerido' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Token inválido' });
        }
        req.user = user;
        next();
    });
};

// Routes

// Autenticación
app.post('/api/auth/login', async (req, res) => {
    const { username, password, tipo } = req.body;

    try {
        if (tipo === 'admin') {
            // Login como administrador
            if (username !== adminUser.username) {
                return res.status(400).json({ success: false, error: 'Credenciales incorrectas' });
            }

            const validPassword = await bcrypt.compare(password, adminUser.password);
            if (!validPassword) {
                return res.status(400).json({ success: false, error: 'Credenciales incorrectas' });
            }

            const token = jwt.sign(
                { id: adminUser.id, username: adminUser.username, tipo: 'admin' },
                JWT_SECRET,
                { expiresIn: '24h' }
            );

            res.json({ 
                success: true, 
                token, 
                user: { username: adminUser.username, tipo: 'admin' } 
            });

        } else if (tipo === 'inquilino') {
            // Login como inquilino
            const inquilino = inquilinos.find(i => i.username === username);
            if (!inquilino) {
                return res.status(400).json({ success: false, error: 'Credenciales incorrectas' });
            }

            const validPassword = await bcrypt.compare(password, inquilino.password);
            if (!validPassword) {
                return res.status(400).json({ success: false, error: 'Credenciales incorrectas' });
            }

            const token = jwt.sign(
                { id: inquilino.id, username: inquilino.username, tipo: 'inquilino' },
                JWT_SECRET,
                { expiresIn: '24h' }
            );

            res.json({ 
                success: true, 
                token, 
                inquilino: { 
                    id: inquilino.id,
                    nombre: inquilino.nombre,
                    cuarto_id: inquilino.cuarto_id 
                } 
            });
        } else {
            res.status(400).json({ success: false, error: 'Tipo de usuario no válido' });
        }
    } catch (error) {
        res.status(500).json({ success: false, error: 'Error en el servidor' });
    }
});

// CRUD Cuartos
app.get('/api/cuartos', authenticateToken, (req, res) => {
    res.json(cuartos);
});

app.post('/api/cuartos', authenticateToken, (req, res) => {
    const nuevoCuarto = {
        id: Math.max(...cuartos.map(c => c.id), 0) + 1,
        ...req.body
    };
    cuartos.push(nuevoCuarto);
    res.json(nuevoCuarto);
});

app.put('/api/cuartos/:id', authenticateToken, (req, res) => {
    const id = parseInt(req.params.id);
    const index = cuartos.findIndex(c => c.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Cuarto no encontrado' });
    }
    
    cuartos[index] = { ...cuartos[index], ...req.body };
    res.json(cuartos[index]);
});

app.delete('/api/cuartos/:id', authenticateToken, (req, res) => {
    const id = parseInt(req.params.id);
    const index = cuartos.findIndex(c => c.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Cuarto no encontrado' });
    }
    
    // Verificar si el cuarto está ocupado
    if (cuartos[index].estado === 'ocupado') {
        return res.status(400).json({ error: 'No se puede eliminar un cuarto ocupado' });
    }
    
    cuartos.splice(index, 1);
    res.json({ message: 'Cuarto eliminado correctamente' });
});

// CRUD Inquilinos
app.get('/api/inquilinos', authenticateToken, (req, res) => {
    res.json(inquilinos.map(i => {
        const { password, ...inquilinoSinPassword } = i;
        return inquilinoSinPassword;
    }));
});

app.post('/api/inquilinos', authenticateToken, async (req, res) => {
    try {
        const hashedPassword = await bcrypt.hash('password123', 10); // Contraseña por defecto
        
        const nuevoInquilino = {
            id: Math.max(...inquilinos.map(i => i.id), 0) + 1,
            password: hashedPassword,
            username: req.body.nombre.toLowerCase(),
            ...req.body
        };
        
        inquilinos.push(nuevoInquilino);
        
        const { password, ...inquilinoSinPassword } = nuevoInquilino;
        res.json(inquilinoSinPassword);
    } catch (error) {
        res.status(500).json({ error: 'Error al crear inquilino' });
    }
});

app.put('/api/inquilinos/:id', authenticateToken, (req, res) => {
    const id = parseInt(req.params.id);
    const index = inquilinos.findIndex(i => i.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Inquilino no encontrado' });
    }
    
    inquilinos[index] = { ...inquilinos[index], ...req.body };
    
    const { password, ...inquilinoSinPassword } = inquilinos[index];
    res.json(inquilinoSinPassword);
});

app.delete('/api/inquilinos/:id', authenticateToken, (req, res) => {
    const id = parseInt(req.params.id);
    const index = inquilinos.findIndex(i => i.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Inquilino no encontrado' });
    }
    
    inquilinos.splice(index, 1);
    res.json({ message: 'Inquilino eliminado correctamente' });
});

// CRUD Pagos
app.get('/api/pagos', authenticateToken, (req, res) => {
    res.json(pagos);
});

app.get('/api/pagos/inquilino/:id', authenticateToken, (req, res) => {
    const inquilinoId = parseInt(req.params.id);
    const pagosInquilino = pagos.filter(p => p.inquilino_id === inquilinoId);
    res.json(pagosInquilino);
});

app.put('/api/pagos/:id', authenticateToken, (req, res) => {
    const id = parseInt(req.params.id);
    const index = pagos.findIndex(p => p.id === id);
    
    if (index === -1) {
        return res.status(404).json({ error: 'Pago no encontrado' });
    }
    
    pagos[index] = { ...pagos[index], ...req.body };
    res.json(pagos[index]);
});

// CRUD Mensajes
app.get('/api/mensajes', authenticateToken, (req, res) => {
    res.json(mensajes);
});

app.get('/api/mensajes/inquilino/:id', authenticateToken, (req, res) => {
    const inquilinoId = parseInt(req.params.id);
    const mensajesInquilino = mensajes.filter(m => m.inquilino_id === inquilinoId);
    res.json(mensajesInquilino);
});

app.post('/api/mensajes', authenticateToken, (req, res) => {
    const nuevoMensaje = {
        id: Math.max(...mensajes.map(m => m.id), 0) + 1,
        fecha: new Date().toISOString().split('T')[0],
        leido: false,
        ...req.body
    };
    mensajes.push(nuevoMensaje);
    res.json(nuevoMensaje);
});

// Ruta para servir el archivo principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});