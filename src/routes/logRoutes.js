const express = require('express');
const router = express.Router();
const logController = require('../controllers/logController');
const { verifyToken } = require('../middlewares/auth');

router.use(verifyToken);

// Rutas para la bitácora
router.get('/order/:orderId', logController.getLogsByOrder);
router.post('/', logController.createLog);
router.delete('/:id', logController.deleteLog);

module.exports = router;
