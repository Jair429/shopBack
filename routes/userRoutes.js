import express from "express";
import User from "../models/User.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", async (req, res) => {
    const { name, lastname, email, password } = req.body;

    const userExists = await User.findOne({ email });
    if (userExists) {
        return res
            .status(400)
            .json({ message: "El correo ya está registrado" });
    }

    const user = new User({ name, lastname, email, password, role: "cliente" });
    await user.save();

    res.status(201).json({
        message: "Usuario cliente registrado correctamente",
    });
});

router.post("/login", async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user)
        return res.status(400).json({ message: "Usuario no encontrado" });

    const isMatch = await user.matchPassword(password);
    if (!isMatch)
        return res.status(400).json({ message: "Contraseña incorrecta" });

    res.json({ token: user.generateJWT(), role: user.role });
});

router.post("/create", protect, authorize("admin"), async (req, res) => {
    const { name, lastname, email, password, role } = req.body;

    if (!["empleado", "moderador"].includes(role)) {
        return res
            .status(400)
            .json({ message: "Solo se pueden crear empleados o moderadores" });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
        return res
            .status(400)
            .json({ message: "El correo ya está registrado" });
    }

    const user = new User({ name, lastname, email, password, role });
    await user.save();

    res.status(201).json({ message: `Usuario ${role} creado correctamente` });
});

router.get("/all", protect, authorize("admin"), async (_req, res) => {
    try {
        const users = await User.find().select("-password");
        res.json(users);
    } catch (error) {
        res.status(500).json({
            message: "Error al obtener usuarios",
            error: error.message,
        });
    }
});

router.put("/edit/:id", protect, authorize("admin"), async (req, res) => {
    try {
        const { name, lastname, email, role } = req.body;

        const user = await User.findById(req.params.id);
        if (!user)
            return res.status(404).json({ message: "Usuario no encontrado" });

        user.name = name || user.name;
        user.lastname = lastname || user.lastname;
        user.email = email || user.email;
        user.role = role || user.role;

        await user.save();
        res.json({ message: "Usuario actualizado correctamente", user });
    } catch (error) {
        res.status(500).json({
            message: "Error al actualizar usuario",
            error: error.message,
        });
    }
});

router.delete("/delete/:id", protect, authorize("admin"), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user)
            return res.status(404).json({ message: "Usuario no encontrado" });

        await user.deleteOne();
        res.json({ message: "Usuario eliminado correctamente" });
    } catch (error) {
        res.status(500).json({
            message: "Error al eliminar usuario",
            error: error.message,
        });
    }
});

export default router;
