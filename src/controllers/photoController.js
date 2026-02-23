const db = require('../config/db');
const sharp = require('sharp');
const heicDecode = require('heic-decode');
const path = require('path');
const fs = require('fs');

// Obtener todas las fotos de una orden
const getPhotosByOrder = async (req, res) => {
    const { orderId } = req.params;
    try {
        const [rows] = await db.execute(
            'SELECT * FROM ServicePhoto WHERE service_order_id = ? AND deleted_at IS NULL ORDER BY fecha_subida DESC',
            [orderId]
        );
        res.status(200).json({ status: 'success', data: rows });
    } catch (error) {
        console.error('Error fetching photos:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Subir una o varias fotos
// Asumimos que multer ya procesó el archivo(s) en la ruta correspondiente
const uploadPhotos = async (req, res) => {
    const { service_order_id, etapa, service_log_id } = req.body;

    if (!service_order_id || !etapa) {
        return res.status(400).json({ status: 'error', message: 'Order ID and etapa are required' });
    }

    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ status: 'error', message: 'No image files provided' });
    }

    const validEtapas = ['Recepcion', 'Proceso', 'Entrega'];
    if (!validEtapas.includes(etapa)) {
        return res.status(400).json({ status: 'error', message: 'Invalid etapa' });
    }

    try {
        const connection = await db.getConnection();
        await connection.beginTransaction();

        const uploadDir = path.join(__dirname, '../../uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }

        // 1. Insertar primero el registro en la bitácora para obtener su ID
        const user_id = req.user.id;
        const [logResult] = await connection.execute(
            'INSERT INTO ServiceLog (service_order_id, user_id, comentario, tipo_evento) VALUES (?, ?, ?, ?)',
            [service_order_id, user_id, `Se subieron ${req.files.length} foto(s) en etapa: ${etapa}`, 'Hito']
        );
        const newLogId = logResult.insertId;

        // 2. Procesar y guardar las fotos enlazadas al nuevo Log ID
        const insertPromises = req.files.map(async (file) => {
            // Generar nombre de archivo único con extensión webp
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
            const filename = `photo-${uniqueSuffix}.webp`;
            const filepath = path.join(uploadDir, filename);

            let imageBuffer = file.buffer;

            // Decodificar HEIC/HEIF a buffer Raw
            if (file.mimetype === 'image/heic' || file.mimetype === 'image/heif') {
                const decoded = await heicDecode({ buffer: file.buffer });
                imageBuffer = await sharp(decoded.data, {
                    raw: { width: decoded.width, height: decoded.height, channels: 4 }
                }).toBuffer();
            }

            // Procesar buffer de imagen con Sharp
            await sharp(imageBuffer)
                .resize({ width: 1200, withoutEnlargement: true }) // Reducir tamaño sí es mayor a 1200px
                .webp({ quality: 80 }) // Convertir a WebP con buena compresión
                .toFile(filepath);

            const dbPath = `/uploads/${filename}`; // Ruta relativa para el frontend

            return connection.execute(
                'INSERT INTO ServicePhoto (service_order_id, service_log_id, ruta_archivo, etapa) VALUES (?, ?, ?, ?)',
                [service_order_id, newLogId, dbPath, etapa]
            );
        });

        await Promise.all(insertPromises);

        await connection.commit();
        connection.release();

        res.status(201).json({ status: 'success', message: 'Photos uploaded successfully' });

    } catch (error) {
        console.error('Error uploading photos:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

module.exports = {
    getPhotosByOrder,
    uploadPhotos
};
