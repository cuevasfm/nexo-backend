const db = require('../config/db');

// Obtener todos los clientes activos
const getAllClients = async (req, res) => {
    try {
        const query = `
            SELECT 
                c.*,
                COUNT(so.id) as total_orders,
                SUM(IF(so.estado IN ('Terminado', 'Entregado'), 1, 0)) as completed_orders,
                SUM(IF(so.estado NOT IN ('Terminado', 'Entregado'), 1, 0)) as pending_orders
            FROM Client c
            LEFT JOIN ServiceOrder so ON c.id = so.client_id AND so.deleted_at IS NULL
            WHERE c.activo = TRUE 
            GROUP BY c.id
            ORDER BY c.id DESC
        `;
        const [rows] = await db.execute(query);

        // Ensure the computed sums are numbers, not strings from the DB driver
        const formattedRows = rows.map(r => ({
            ...r,
            total_orders: parseInt(r.total_orders || 0, 10),
            completed_orders: parseInt(r.completed_orders || 0, 10),
            pending_orders: parseInt(r.pending_orders || 0, 10)
        }));

        res.status(200).json({ status: 'success', data: formattedRows });
    } catch (error) {
        console.error('Error fetching clients:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Obtener un cliente por ID
const getClientById = async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await db.execute('SELECT * FROM Client WHERE id = ? AND activo = TRUE', [id]);
        if (rows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Client not found' });
        }
        res.status(200).json({ status: 'success', data: rows[0] });
    } catch (error) {
        console.error('Error fetching client:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Crear un nuevo cliente
const createClient = async (req, res) => {
    const { nombre_completo, telefono, email, direccion } = req.body;

    if (!nombre_completo || !telefono) {
        return res.status(400).json({ status: 'error', message: 'Name and phone are required' });
    }

    try {
        const [result] = await db.execute(
            'INSERT INTO Client (nombre_completo, telefono, email, direccion) VALUES (?, ?, ?, ?)',
            [nombre_completo, telefono, email || null, direccion || null]
        );
        res.status(201).json({
            status: 'success',
            message: 'Client created successfully',
            data: { id: result.insertId, nombre_completo, telefono, email, direccion }
        });
    } catch (error) {
        console.error('Error creating client:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Actualizar un cliente
const updateClient = async (req, res) => {
    const { id } = req.params;
    const { nombre_completo, telefono, email, direccion } = req.body;

    if (!nombre_completo || !telefono) {
        return res.status(400).json({ status: 'error', message: 'Name and phone are required' });
    }

    try {
        const [result] = await db.execute(
            'UPDATE Client SET nombre_completo = ?, telefono = ?, email = ?, direccion = ? WHERE id = ?',
            [nombre_completo, telefono, email || null, direccion || null, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'Client not found' });
        }

        res.status(200).json({ status: 'success', message: 'Client updated successfully' });
    } catch (error) {
        console.error('Error updating client:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Desactivar un cliente (Soft Delete)
const deleteClient = async (req, res) => {
    const { id } = req.params;

    try {
        // Verificar si el cliente tiene órdenes de servicio
        const [orders] = await db.execute('SELECT COUNT(*) as count FROM ServiceOrder WHERE client_id = ? AND deleted_at IS NULL', [id]);
        if (orders[0].count > 0) {
            return res.status(400).json({ status: 'error', message: 'No se puede eliminar un cliente que tiene órdenes asocidadas.' });
        }

        const [result] = await db.execute(
            'UPDATE Client SET activo = FALSE, deleted_at = CURRENT_TIMESTAMP WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'Client not found' });
        }

        res.status(200).json({ status: 'success', message: 'Client deleted successfully' });
    } catch (error) {
        console.error('Error deleting client:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

module.exports = {
    getAllClients,
    getClientById,
    createClient,
    updateClient,
    deleteClient
};
