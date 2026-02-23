const db = require('./src/config/db');

async function runFix() {
    try {
        console.log("Conectando a la DB para arreglar el hash de admin@nexo.com...");
        const [result] = await db.execute(
            "UPDATE AppUser SET password_hash = '$2b$10$NQDRh7r24EfLfWB/nxkRSe0iGBU6FNjvEU/jHFQIehSnqPxV2un6q' WHERE email = 'admin@nexo.com'"
        );
        console.log("Resultado del update:", result);
        console.log("¡Éxito! Ya puedes iniciar sesión de inmediato con la contraseña: admin123");
        process.exit(0);
    } catch (e) {
        console.error("Error al actualizar la BD:", e);
        process.exit(1);
    }
}
runFix();
