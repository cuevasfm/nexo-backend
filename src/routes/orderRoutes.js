const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { verifyToken } = require('../middlewares/auth');

router.use(verifyToken);

router.get('/', orderController.getAllOrders);
router.get('/client/:client_id', orderController.getOrdersByClientId);
router.get('/:id', orderController.getOrderById);
router.post('/', orderController.createOrder); // Crea orden y bitácora
router.put('/:id', orderController.updateOrder); // Modifica información básica
router.put('/:id/status', orderController.updateOrderStatus); // Actualiza estado y bitácora
router.delete('/:id', orderController.deleteOrder); // Soft delete (solo admin en controlador)

module.exports = router;
