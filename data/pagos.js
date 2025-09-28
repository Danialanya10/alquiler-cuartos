// Simulación de base de datos - Pagos
const pagos = [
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
    },
    { 
        id: 3, 
        inquilino_id: 1, 
        tipo: "agua", 
        monto: 30, 
        fecha_vencimiento: "2025-10-10", 
        estado: "pagado",
        descripcion: "Servicio de agua agosto 2025"
    },
    { 
        id: 4, 
        inquilino_id: 2, 
        tipo: "alquiler", 
        monto: 350, 
        fecha_vencimiento: "2025-10-05", 
        estado: "pendiente",
        descripcion: "Alquiler octubre 2025"
    }
];