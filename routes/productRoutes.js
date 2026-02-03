import express from "express";
import Product from "../models/Product.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post(
    "/",
    protect,
    authorize("admin", "moderador", "empleado"),
    async (req, res) => {
        try {
            const product = new Product(req.body);
            await product.save();

            console.log("Producto creado:", product);
            res.status(201).json({
                message: "Producto creado correctamente",
                product,
            });
        } catch (error) {
            res.status(500).json({
                message: "Error al crear producto",
                error: error.message,
            });
        }
    },
);

router.get("/", async (req, res) => {
    try {
        const { category, brand, minPrice, maxPrice } = req.query;
        const filter = {};

        if (category) filter.category = category;
        if (brand) filter.brand = brand;
        if (minPrice || maxPrice) {
            filter.price = {};
            if (minPrice) filter.price.$gte = Number(minPrice);
            if (maxPrice) filter.price.$lte = Number(maxPrice);
        }

        const products = await Product.find(filter);
        res.json(products);
    } catch (error) {
        res.status(500).json({
            message: "Error al obtener productos",
            error: error.message,
        });
    }
});

router.get("/:id", async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: "Producto no encontrado" });
        }
        res.json(product);
    } catch (error) {
        res.status(500).json({
            message: "Error al obtener producto",
            error: error.message,
        });
    }
});

router.put(
    "/:id",
    protect,
    authorize("admin", "moderador", "empleado"),
    async (req, res) => {
        try {
            const product = await Product.findByIdAndUpdate(
                req.params.id,
                req.body,
                { new: true },
            );
            if (!product) {
                return res
                    .status(404)
                    .json({ message: "Producto no encontrado" });
            }
            res.json({
                message: "Producto actualizado correctamente",
                product,
            });
        } catch (error) {
            res.status(500).json({
                message: "Error al actualizar producto",
                error: error.message,
            });
        }
    },
);

router.delete(
    "/:id",
    protect,
    authorize("admin", "moderador"),
    async (req, res) => {
        try {
            const product = await Product.findByIdAndDelete(req.params.id);
            if (!product) {
                return res
                    .status(404)
                    .json({ message: "Producto no encontrado" });
            }
            res.json({ message: "Producto eliminado correctamente" });
        } catch (error) {
            res.status(500).json({
                message: "Error al eliminar producto",
                error: error.message,
            });
        }
    },
);

export default router;
