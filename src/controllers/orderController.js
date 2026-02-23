const db = require('../config/db');

// Obtener todas las órdenes de servicio
const getAllOrders = async (req, res) => {
    try {
        const query = `
            SELECT so.*, 
                   c.nombre_completo as cliente_nombre,
                   u.nombre as tecnico_nombre
            FROM ServiceOrder so
            JOIN Client c ON so.client_id = c.id
            JOIN AppUser u ON so.user_id = u.id
            WHERE so.deleted_at IS NULL
            ORDER BY so.id DESC
        `;
        const [rows] = await db.execute(query);
        res.status(200).json({ status: 'success', data: rows });
    } catch (error) {
        console.error('Error fetching orders:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Obtener una orden por ID
const getOrderById = async (req, res) => {
    const { id } = req.params;
    try {
        const query = `
            SELECT so.*, 
                   c.nombre_completo as cliente_nombre,
                   u.nombre as tecnico_nombre
            FROM ServiceOrder so
            JOIN Client c ON so.client_id = c.id
            JOIN AppUser u ON so.user_id = u.id
            WHERE so.id = ? AND so.deleted_at IS NULL
        `;
        const [rows] = await db.execute(query, [id]);
        if (rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Order not found' });
        }
        res.status(200).json({ status: 'success', data: rows[0] });
    } catch (error) {
        console.error('Error fetching order:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Obtener órdenes por ID de cliente
const getOrdersByClientId = async (req, res) => {
    const { client_id } = req.params;
    try {
        const query = `
            SELECT so.*, 
                   c.nombre_completo as cliente_nombre,
                   u.nombre as tecnico_nombre
            FROM ServiceOrder so
            JOIN Client c ON so.client_id = c.id
            JOIN AppUser u ON so.user_id = u.id
            WHERE so.client_id = ? AND so.deleted_at IS NULL
            ORDER BY so.id DESC
        `;
        const [rows] = await db.execute(query, [client_id]);
        res.status(200).json({ status: 'success', data: rows });
    } catch (error) {
        console.error('Error fetching orders by client:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Crear una nueva orden de servicio
const createOrder = async (req, res) => {
    const { client_id, equipo_recibido, descripcion_servicio, costo_minimo, tipo_servicio, direccion_servicio } = req.body;

    // El user_id (técnico que recibe) viene del token JWT
    const user_id = req.user.id;

    if (!client_id || !equipo_recibido || !descripcion_servicio) {
        return res.status(400).json({ status: 'error', message: 'Missing required fields' });
    }

    const type = tipo_servicio === 'En situ' ? 'En situ' : 'Lab';
    const address = type === 'Lab' ? null : (direccion_servicio || null);

    try {
        const [result] = await db.execute(
            'INSERT INTO ServiceOrder (client_id, user_id, equipo_recibido, descripcion_servicio, costo_minimo, tipo_servicio, direccion_servicio) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [client_id, user_id, equipo_recibido, descripcion_servicio, costo_minimo || 0.00, type, address]
        );

        // Crear registro en la bitácora automáticamente
        await db.execute(
            'INSERT INTO ServiceLog (service_order_id, user_id, comentario, tipo_evento) VALUES (?, ?, ?, ?)',
            [result.insertId, user_id, 'Orden creada y equipo recibido en sucursal.', 'Hito']
        );

        res.status(201).json({
            status: 'success',
            message: 'Order created successfully',
            data: { id: result.insertId }
        });
    } catch (error) {
        console.error('Error creating order:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Actualizar el estado de una orden
const updateOrderStatus = async (req, res) => {
    const { id } = req.params;
    const { estado, comentario } = req.body;
    const user_id = req.user.id;

    if (!estado) {
        return res.status(400).json({ status: 'error', message: 'Estado is required' });
    }

    const validStates = ['Pendiente', 'En Revisión', 'Esperando Refacción', 'Terminado', 'Entregado'];
    if (!validStates.includes(estado)) {
        return res.status(400).json({ status: 'error', message: 'Invalid state provided' });
    }

    try {
        // Actualizar la orden
        let updateQuery = 'UPDATE ServiceOrder SET estado = ?';
        const queryParams = [estado];

        if (estado === 'Entregado') {
            updateQuery += ', fecha_entrega = CURRENT_DATE';
        }

        updateQuery += ' WHERE id = ?';
        queryParams.push(id);

        const [result] = await db.execute(updateQuery, queryParams);

        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'Order not found' });
        }

        // Registrar el cambio de estado en la bitácora
        await db.execute(
            'INSERT INTO ServiceLog (service_order_id, user_id, comentario, tipo_evento) VALUES (?, ?, ?, ?)',
            [id, user_id, comentario || `Estado cambiado a: ${estado}`, 'Cambio de Estado']
        );

        res.status(200).json({ status: 'success', message: 'Order status updated successfully' });
    } catch (error) {
        console.error('Error updating order status:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Editar información de una orden (equipo, descripcion, costo, tecnico, ubicacion)
const updateOrder = async (req, res) => {
    const { id } = req.params;
    const { equipo_recibido, descripcion_servicio, costo_minimo, user_id, tipo_servicio, direccion_servicio } = req.body;

    // Validar datos básicos
    if (!equipo_recibido || !descripcion_servicio || !user_id) {
        return res.status(400).json({ status: 'error', message: 'Faltan campos obligatorios' });
    }

    const type = tipo_servicio === 'En situ' ? 'En situ' : 'Lab';
    const address = type === 'Lab' ? null : (direccion_servicio || null);

    try {
        const [result] = await db.execute(
            'UPDATE ServiceOrder SET equipo_recibido = ?, descripcion_servicio = ?, costo_minimo = ?, user_id = ?, tipo_servicio = ?, direccion_servicio = ? WHERE id = ? AND deleted_at IS NULL',
            [equipo_recibido, descripcion_servicio, costo_minimo || 0.00, user_id, type, address, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'Orden no encontrada' });
        }

        res.status(200).json({ status: 'success', message: 'Order updated successfully' });
    } catch (error) {
        console.error('Error updating order:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Eliminar una orden (Soft Delete)
const deleteOrder = async (req, res) => {
    const { id } = req.params;

    // Podríamos restringir para que solo Admin pueda borrar órdenes si queremos
    if (req.user.rol !== 'Admin') {
        return res.status(403).json({ status: 'error', message: 'Require Admin Role to delete order!' });
    }

    try {
        const [result] = await db.execute(
            'UPDATE ServiceOrder SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'Order not found' });
        }

        res.status(200).json({ status: 'success', message: 'Order deleted successfully' });
    } catch (error) {
        console.error('Error deleting order:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

module.exports = {
    getAllOrders,
    getOrderById,
    getOrdersByClientId,
    createOrder,
    updateOrder,
    updateOrderStatus,
    deleteOrder
};
