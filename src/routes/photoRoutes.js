const express = require('express');
const router = express.Router();
const photoController = require('../controllers/photoController');
const { verifyToken } = require('../middlewares/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configurar multer para guardar uploads localmente
const uploadDir = path.join(__dirname, '../../uploads');

// Crear la carpeta de uploads si no existe
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Cambiamos a memoryStorage para que multer retorne el buffer
// (y así poder procesarlo con Sharp antes de guardar a disco)
const storage = multer.memoryStorage();

const upload = multer({ storage: storage });

router.use(verifyToken);

// Obtener fotos
router.get('/order/:orderId', photoController.getPhotosByOrder);

// Subir fotos (acepta múltiples imágenes bajo el campo 'photos')
router.post('/upload', upload.array('photos', 10), photoController.uploadPhotos);

module.exports = router;
