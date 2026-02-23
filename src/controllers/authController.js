const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Autenticación de usuario
const login = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ status: 'error', message: 'Please provide email and password' });
    }

    try {
        // Buscar el usuario por email
        const [rows] = await db.execute('SELECT * FROM AppUser WHERE email = ? AND activo = TRUE', [email]);
        const user = rows[0];

        if (!user) {
            return res.status(404).json({ status: 'error', message: 'User not found or inactive' });
        }

        // Verificar contraseña
        const passwordIsValid = await bcrypt.compare(password, user.password_hash);
        if (!passwordIsValid) {
            return res.status(401).json({ status: 'error', message: 'Invalid password' });
        }

        // Generar token JWT
        const token = jwt.sign(
            { id: user.id, rol: user.rol, nombre: user.nombre },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
        );

        res.status(200).json({
            status: 'success',
            data: {
                user: {
                    id: user.id,
                    nombre: user.nombre,
                    email: user.email,
                    rol: user.rol
                },
                token
            }
        });
    } catch (error) {
        console.error('Error in login:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Crear usuario (Solo Admin)
const createUser = async (req, res) => {
    const { nombre, email, password, rol } = req.body;

    if (!nombre || !email || !password || !rol) {
        return res.status(400).json({ status: 'error', message: 'Please provide all required fields' });
    }

    try {
        // Hashear contraseña
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const [result] = await db.execute(
            'INSERT INTO AppUser (nombre, email, password_hash, rol) VALUES (?, ?, ?, ?)',
            [nombre, email, passwordHash, rol]
        );

        res.status(201).json({
            status: 'success',
            message: 'User created successfully',
            data: {
                id: result.insertId,
                nombre,
                email,
                rol
            }
        });
    } catch (error) {
        console.error('Error creating user:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ status: 'error', message: 'Email already exists' });
        }
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

// Editar un usuario existente
const updateUser = async (req, res) => {
    const { id } = req.params;
    const { nombre, email, password, rol, activo } = req.body;
    const adminId = req.user.id;

    try {
        const [userRows] = await db.execute('SELECT * FROM AppUser WHERE id = ? AND deleted_at IS NULL', [id]);
        if (userRows.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Usuario no encontrado' });
        }
        const currentUser = userRows[0];

        let finalRol = rol || currentUser.rol;
        // The API might receive `activo` as a boolean from the JSON body
        let finalActivo = activo !== undefined ? (activo === true || activo === 'true' || activo === 1) : currentUser.activo;

        // Regla 1: Un administrador no puede cambiar su propio rol ni desactivarse
        if (parseInt(id) === adminId) {
            if (finalRol !== currentUser.rol || finalActivo !== Boolean(currentUser.activo)) {
                return res.status(400).json({ status: 'error', message: 'No puedes cambiar tu propio rol ni desactivarte por seguridad.' });
            }
        }

        // Regla 2: Prevenir que el sistema se quede sin administradores
        if ((currentUser.rol === 'Admin' && currentUser.activo) && (finalRol !== 'Admin' || !finalActivo)) {
            const [adminRows] = await db.execute("SELECT COUNT(*) as count FROM AppUser WHERE rol = 'Admin' AND activo = TRUE AND deleted_at IS NULL");
            const activeAdmins = adminRows[0].count;
            if (activeAdmins <= 1) {
                return res.status(400).json({ status: 'error', message: 'Debe existir al menos un usuario administrador activo en el sistema.' });
            }
        }

        if (password) {
            const salt = await bcrypt.genSalt(10);
            const password_hash = await bcrypt.hash(password, salt);
            await db.execute(
                'UPDATE AppUser SET nombre = ?, email = ?, password_hash = ?, rol = ?, activo = ? WHERE id = ?',
                [nombre || currentUser.nombre, email || currentUser.email, password_hash, finalRol, finalActivo, id]
            );
        } else {
            await db.execute(
                'UPDATE AppUser SET nombre = ?, email = ?, rol = ?, activo = ? WHERE id = ?',
                [nombre || currentUser.nombre, email || currentUser.email, finalRol, finalActivo, id]
            );
        }

        res.status(200).json({ status: 'success', message: 'Usuario actualizado correctamente' });
    } catch (error) {
        console.error('Error updating user:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ status: 'error', message: 'El correo ya está en uso por otro usuario.' });
        }
        res.status(500).json({ status: 'error', message: 'Error interno del servidor' });
    }
};

// Obtener todos los usuarios (Para asignar técnicos en las órdenes)
const getAllUsers = async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT id, nombre, email, rol, activo FROM AppUser WHERE deleted_at IS NULL');
        res.status(200).json({ status: 'success', data: rows });
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
};

module.exports = {
    login,
    createUser,
    updateUser,
    getAllUsers
};
