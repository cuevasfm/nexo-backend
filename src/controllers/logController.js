const db = require('../config/db');

// Obtener la bitácora de una orden específica (Expediente)
const getLogsByOrder = async (req, res) => {
    const { orderId } = req.params;
    try {
        const query = `
            SELECT sl.*, u.nombre as autor
            FROM ServiceLog sl
            JOIN AppUser u ON sl.user_id = u.id
            WHERE sl.service_order_id = ? AND sl.deleted_at IS NULL
            ORDER BY sl.fecha_registro DESC
        `;
        const [rows] = await db.execute(query, [orderId]);
        res.status(200).json({ status: 'success', data: rows });
    } catch (error) {
        console.error('Error fetching logs:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Crear una nota/diagnóstico en la bitácora
const createLog = async (req, res) => {
    const { service_order_id, comentario, tipo_evento } = req.body;
    const user_id = req.user.id;

    if (!service_order_id || !comentario) {
        return res.status(400).json({ status: 'error', message: 'Order ID and Comentario are required' });
    }

    const type = tipo_evento || 'Nota General';
    const validEvents = ['Nota General', 'Cambio de Estado', 'Hito', 'Diagnóstico'];
    if (!validEvents.includes(type)) {
        return res.status(400).json({ status: 'error', message: 'Invalid tipo_evento' });
    }

    try {
        const connection = await db.getConnection();
        await connection.beginTransaction();

        const [result] = await connection.execute(
            'INSERT INTO ServiceLog (service_order_id, user_id, comentario, tipo_evento) VALUES (?, ?, ?, ?)',
            [service_order_id, user_id, comentario, type]
        );

        // Si es un Cambio de Estado y se proporcionó un nuevo_estado, actualizar la Orden
        if (type === 'Cambio de Estado' && req.body.nuevo_estado) {
            const validOrderStatuses = ['Pendiente', 'En Revisión', 'Esperando Refacción', 'Terminado', 'Entregado'];
            if (validOrderStatuses.includes(req.body.nuevo_estado)) {
                await connection.execute(
                    'UPDATE ServiceOrder SET estado = ? WHERE id = ?',
                    [req.body.nuevo_estado, service_order_id]
                );
            }
        }

        await connection.commit();
        connection.release();

        res.status(201).json({
            status: 'success',
            message: 'Log created successfully',
            data: { id: result.insertId }
        });
    } catch (error) {
        console.error('Error creating log:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Eliminar un log si es Admin y han pasado menos de 10 min
const deleteLog = async (req, res) => {
    const { id } = req.params;
    const user = req.user;

    if (user.rol !== 'Admin') {
        return res.status(403).json({ status: 'error', message: 'Sólo administradores pueden eliminar notas' });
    }

    try {
        const [rows] = await db.execute('SELECT * FROM ServiceLog WHERE id = ?', [id]);
        if (rows.length === 0 || rows[0].deleted_at !== null) {
            return res.status(404).json({ status: 'error', message: 'Nota no encontrada' });
        }

        const log = rows[0];
        const logDateMs = new Date(log.fecha_registro).getTime();
        const nowMs = Date.now();
        const diffMin = (nowMs - logDateMs) / (1000 * 60);

        if (diffMin > 10) {
            return res.status(400).json({ status: 'error', message: 'No se pueden eliminar notas después de 10 minutos' });
        }

        await db.execute('UPDATE ServiceLog SET deleted_at = NOW() WHERE id = ?', [id]);

        // Si el hito era una subida de fotos, eliminar también (marcar oculta) las fotos enlazadas
        await db.execute('UPDATE ServicePhoto SET deleted_at = NOW() WHERE service_log_id = ?', [id]);

        res.status(200).json({ status: 'success', message: 'Nota eliminada correctamente' });

    } catch (error) {
        console.error('Error deleting log:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

module.exports = {
    getLogsByOrder,
    createLog,
    deleteLog
};
