const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken, verifyAdmin } = require('../middlewares/auth');

// Ruta pública de login
router.post('/login', authController.login);

// Ruta protegida para obtener listado de usuarios (técnicos admins)
router.get('/users', [verifyToken], authController.getAllUsers);

// Ruta protegida para crear usuarios (Solo Admin)
router.post('/register', [verifyToken, verifyAdmin], authController.createUser);

// Ruta protegida para editar usuarios (Solo Admin)
router.put('/users/:id', [verifyToken, verifyAdmin], authController.updateUser);

module.exports = router;
