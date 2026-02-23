const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { verifyToken } = require('../middlewares/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, '../../uploads/pdfs');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir)
    },
    filename: function (req, file, cb) {
        cb(null, 'orden-' + req.params.id + '-' + Date.now() + '.pdf')
    }
});
const upload = multer({ storage: storage });

router.use(verifyToken);

router.get('/', orderController.getAllOrders);
router.get('/client/:client_id', orderController.getOrdersByClientId);
router.get('/:id', orderController.getOrderById);
router.post('/', orderController.createOrder); // Crea orden y bitácora
router.put('/:id', orderController.updateOrder); // Modifica información básica
router.put('/:id/status', orderController.updateOrderStatus); // Actualiza estado y bitácora
router.delete('/:id', orderController.deleteOrder); // Soft delete (solo admin en controlador)

// Subir PDF temporal/permanente para compartir por URL nativa
router.post('/:id/pdf', upload.single('pdf'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ status: 'error', message: 'No PDF upload' });
    }
    res.json({ status: 'success', url: `/uploads/pdfs/${req.file.filename}` });
});

module.exports = router;
