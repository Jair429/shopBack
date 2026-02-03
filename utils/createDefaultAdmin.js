import User from "../models/User.js";
import bcrypt from "bcryptjs";

const createDefaultAdmin = async () => {
    try {
        const adminEmail = process.env.DEFAULT_ADMIN_EMAIL || "admin@miapp.com";

        let admin = await User.findOne({ email: adminEmail });

        if (admin) {
            console.log("⚠️ Admin ya existe, actualizando datos...");

            admin.name = process.env.DEFAULT_ADMIN_NAME || "Default";
            admin.lastname = process.env.DEFAULT_ADMIN_LASTNAME || "Admin";
            admin.password = process.env.DEFAULT_ADMIN_PASSWORD || "admin123";
            admin.role = "admin";

            await admin.save();
            console.log("✅ Admin actualizado correctamente:", admin.email);
        } else {
            console.log("⚠️ No existe admin, creando uno nuevo...");

            admin = new User({
                name: process.env.DEFAULT_ADMIN_NAME || "Default",
                lastname: process.env.DEFAULT_ADMIN_LASTNAME || "Admin",
                email: adminEmail,
                password: process.env.DEFAULT_ADMIN_PASSWORD || "admin123",
                role: "admin",
            });

            await admin.save();
            console.log("✅ Admin creado correctamente:", admin.email);
        }
    } catch (error) {
        console.error("❌ Error al crear/actualizar admin:", error.message);
    }
};

export default createDefaultAdmin;
