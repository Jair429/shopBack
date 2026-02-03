import express from "express";
import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

function isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

async function getOrCreateCart(userId) {
    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
        cart = new Cart({ user: userId, items: [], shipping: {} });
        await cart.save();
    }
    return cart;
}

router.get("/", protect, async (req, res) => {
    try {
        const cart = await getOrCreateCart(req.user._id);
        const populated = await Cart.findById(cart._id).populate(
            "items.product",
        );
        res.json(populated);
    } catch (error) {
        res.status(500).json({
            message: "Error al obtener el carrito",
            error: error.message,
        });
    }
});

router.post("/items", protect, async (req, res) => {
    try {
        const { productId, quantity } = req.body;

        if (!productId || !isValidObjectId(productId)) {
            return res.status(400).json({ message: "productId inválido" });
        }

        const qty = Number(quantity ?? 1);
        if (!Number.isFinite(qty) || qty < 1) {
            return res
                .status(400)
                .json({ message: "quantity debe ser un número >= 1" });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Producto no encontrado" });
        }

        const cart = await getOrCreateCart(req.user._id);

        const existing = cart.items.find(
            (i) => i.product.toString() === productId,
        );

        const newQty = existing ? existing.quantity + qty : qty;

        if (product.stock < newQty) {
            return res.status(400).json({
                message: `Stock insuficiente. Stock disponible: ${product.stock}`,
            });
        }

        if (existing) {
            existing.quantity = newQty;
        } else {
            cart.items.push({ product: product._id, quantity: newQty });
        }

        await cart.save();
        const populated = await Cart.findById(cart._id).populate(
            "items.product",
        );
        res.status(201).json(populated);
    } catch (error) {
        res.status(500).json({
            message: "Error al agregar producto al carrito",
            error: error.message,
        });
    }
});

router.put("/items/:productId", protect, async (req, res) => {
    try {
        const { productId } = req.params;
        const { quantity } = req.body;

        if (!productId || !isValidObjectId(productId)) {
            return res.status(400).json({ message: "productId inválido" });
        }

        const qty = Number(quantity);
        if (!Number.isFinite(qty) || qty < 1) {
            return res
                .status(400)
                .json({ message: "quantity debe ser un número >= 1" });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Producto no encontrado" });
        }

        if (product.stock < qty) {
            return res.status(400).json({
                message: `Stock insuficiente. Stock disponible: ${product.stock}`,
            });
        }

        const cart = await getOrCreateCart(req.user._id);

        const existing = cart.items.find(
            (i) => i.product.toString() === productId,
        );
        if (!existing) {
            return res
                .status(404)
                .json({ message: "El producto no está en el carrito" });
        }

        existing.quantity = qty;
        await cart.save();

        const populated = await Cart.findById(cart._id).populate(
            "items.product",
        );
        res.json(populated);
    } catch (error) {
        res.status(500).json({
            message: "Error al actualizar cantidad del carrito",
            error: error.message,
        });
    }
});

router.delete("/items/:productId", protect, async (req, res) => {
    try {
        const { productId } = req.params;

        if (!productId || !isValidObjectId(productId)) {
            return res.status(400).json({ message: "productId inválido" });
        }

        const cart = await getOrCreateCart(req.user._id);

        const before = cart.items.length;
        cart.items = cart.items.filter(
            (i) => i.product.toString() !== productId,
        );

        if (cart.items.length === before) {
            return res
                .status(404)
                .json({ message: "El producto no está en el carrito" });
        }

        await cart.save();
        const populated = await Cart.findById(cart._id).populate(
            "items.product",
        );
        res.json(populated);
    } catch (error) {
        res.status(500).json({
            message: "Error al eliminar producto del carrito",
            error: error.message,
        });
    }
});

router.delete("/", protect, async (req, res) => {
    try {
        const cart = await getOrCreateCart(req.user._id);
        cart.items = [];
        await cart.save();
        const populated = await Cart.findById(cart._id).populate(
            "items.product",
        );
        res.json(populated);
    } catch (error) {
        res.status(500).json({
            message: "Error al vaciar el carrito",
            error: error.message,
        });
    }
});

router.put("/shipping", protect, async (req, res) => {
    try {
        const { provincia, distrito, direccion } = req.body;

        if (
            !provincia ||
            !distrito ||
            !direccion ||
            String(provincia).trim().length === 0 ||
            String(distrito).trim().length === 0 ||
            String(direccion).trim().length === 0
        ) {
            return res.status(400).json({
                message:
                    "Datos de envío incompletos. Se requiere provincia, distrito y direccion.",
            });
        }

        const cart = await getOrCreateCart(req.user._id);

        cart.shipping = {
            provincia: String(provincia).trim(),
            distrito: String(distrito).trim(),
            direccion: String(direccion).trim(),
        };

        await cart.save();
        const populated = await Cart.findById(cart._id).populate(
            "items.product",
        );
        res.json(populated);
    } catch (error) {
        res.status(500).json({
            message: "Error al guardar datos de envío",
            error: error.message,
        });
    }
});

export default router;
