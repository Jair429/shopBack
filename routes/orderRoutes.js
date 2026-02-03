import express from "express";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Cart from "../models/Cart.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import stripe from "../config/stripe.js";
import { generatePurchaseCode } from "../utils/purchaseCode.js";

const router = express.Router();

function toStripeAmountPEN(amountInSoles) {
    const n = Number(amountInSoles);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n * 100);
}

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

function normalizeShipping(shipping) {
    const provincia = String(shipping?.provincia ?? "").trim();
    const distrito = String(shipping?.distrito ?? "").trim();
    const direccion = String(shipping?.direccion ?? "").trim();

    return { provincia, distrito, direccion };
}

function validateShipping(shipping) {
    const { provincia, distrito, direccion } = normalizeShipping(shipping);

    if (!provincia || !distrito || !direccion) {
        return {
            ok: false,
            message:
                "Datos de envío incompletos. Se requiere provincia, distrito y direccion.",
        };
    }

    return { ok: true, shipping: { provincia, distrito, direccion } };
}

router.post("/checkout", protect, async (req, res) => {
    try {
        const cart = await getOrCreateCart(req.user._id);

        if (!cart.items || cart.items.length === 0) {
            return res.status(400).json({ message: "El carrito está vacío" });
        }

        const shippingCandidate = req.body?.shipping ?? cart.shipping;
        const shippingValidation = validateShipping(shippingCandidate);
        if (!shippingValidation.ok) {
            return res
                .status(400)
                .json({ message: shippingValidation.message });
        }
        const shipping = shippingValidation.shipping;

        let total = 0;
        const items = await Promise.all(
            cart.items.map(async (item) => {
                const productId = item.product?.toString?.() ?? item.product;

                if (!productId || !isValidObjectId(productId)) {
                    throw new Error("Producto inválido en carrito");
                }

                const product = await Product.findById(productId);
                if (!product) {
                    throw new Error("Producto no encontrado");
                }

                const qty = Number(item.quantity);
                if (!Number.isFinite(qty) || qty < 1) {
                    throw new Error("Cantidad inválida en carrito");
                }

                if (product.stock < qty) {
                    throw new Error(
                        `Stock insuficiente para ${product.name}. Stock: ${product.stock}`,
                    );
                }

                const unitPrice = Number(product.price);
                const lineTotal = unitPrice * qty;
                total += lineTotal;

                return {
                    product: product._id,
                    quantity: qty,
                    unitPrice,
                    lineTotal,
                };
            }),
        );

        let purchaseCode = generatePurchaseCode("ORD");
        let order;
        for (let attempt = 0; attempt < 3; attempt++) {
            try {
                order = new Order({
                    purchaseCode,
                    user: req.user._id,
                    shipping,
                    products: items,
                    currency: "pen",
                    totalAmount: total,
                    paymentStatus: "pendiente",
                });
                await order.save();
                break;
            } catch (err) {
                if (err?.code === 11000 && err?.keyPattern?.purchaseCode) {
                    purchaseCode = generatePurchaseCode("ORD");
                    continue;
                }
                throw err;
            }
        }

        if (!order) {
            return res.status(500).json({
                message:
                    "No se pudo generar un código de compra único. Intenta nuevamente.",
            });
        }

        const paymentIntent = await stripe.paymentIntents.create({
            amount: toStripeAmountPEN(total),
            currency: "pen",
            payment_method_types: ["card"],
            metadata: {
                orderId: order._id.toString(),
                purchaseCode: order.purchaseCode,
                userId: req.user._id.toString(),
            },
        });

        order.stripePaymentIntentId = paymentIntent.id;
        await order.save();

        cart.shipping = shipping;
        await cart.save();

        res.json({
            clientSecret: paymentIntent.client_secret,
            orderId: order._id,
            purchaseCode: order.purchaseCode,
            currency: "pen",
            amount: total,
        });
    } catch (error) {
        res.status(500).json({
            message: "Error en checkout",
            error: error.message,
        });
    }
});

router.get("/my-orders", protect, async (req, res) => {
    try {
        const orders = await Order.find({ user: req.user._id })
            .sort({ createdAt: -1 })
            .populate("products.product");
        res.json(orders);
    } catch (error) {
        res.status(500).json({
            message: "Error al obtener compras",
            error: error.message,
        });
    }
});

router.get(
    "/user/:id",
    protect,
    authorize("admin", "moderador"),
    async (req, res) => {
        try {
            const orders = await Order.find({ user: req.params.id })
                .sort({ createdAt: -1 })
                .populate("products.product");
            res.json(orders);
        } catch (error) {
            res.status(500).json({
                message: "Error al obtener compras del usuario",
                error: error.message,
            });
        }
    },
);

export default router;
