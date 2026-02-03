import express from "express";
import mongoose from "mongoose";
import stripe from "../config/stripe.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Cart from "../models/Cart.js";

const router = express.Router();

function getOrderIdFromPaymentIntent(paymentIntent) {
    const orderId = paymentIntent?.metadata?.orderId;
    return orderId && String(orderId).trim().length
        ? String(orderId).trim()
        : null;
}

function safeHeader(req, name) {
    const v = req.headers?.[name];
    if (!v) return null;
    const s = Array.isArray(v) ? v.join(",") : String(v);
    return s.length > 200 ? `${s.slice(0, 200)}...` : s;
}

function safeBodyInfo(body) {
    if (Buffer.isBuffer(body)) {
        return { type: "buffer", size: body.length };
    }
    if (body === undefined) return { type: "undefined" };
    if (body === null) return { type: "null" };
    return { type: typeof body };
}

async function markOrderFailedByPaymentIntent(paymentIntent) {
    const orderId = getOrderIdFromPaymentIntent(paymentIntent);
    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) return;

    await Order.findByIdAndUpdate(
        orderId,
        { paymentStatus: "fallido" },
        { new: true },
    );
}

async function decrementStockAtomically(order) {
    for (const item of order.products) {
        const productId = item.product?.toString?.() ?? item.product;
        const qty = Number(item.quantity);

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            throw new Error("Producto inválido en orden al descontar stock");
        }
        if (!Number.isFinite(qty) || qty < 1) {
            throw new Error("Cantidad inválida en orden al descontar stock");
        }

        const updated = await Product.findOneAndUpdate(
            { _id: productId, stock: { $gte: qty } },
            { $inc: { stock: -qty } },
            { new: true },
        );

        if (!updated) {
            throw new Error(
                `Stock insuficiente al confirmar pago. productId=${productId} qty=${qty}`,
            );
        }
    }
}

async function clearUserCart(userId) {
    if (!userId) return;
    await Cart.findOneAndUpdate(
        { user: userId },
        { $set: { items: [] } },
        { new: true },
    );
}

async function handlePaymentIntentSucceeded(paymentIntent) {
    const orderId = getOrderIdFromPaymentIntent(paymentIntent);
    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
        throw new Error(
            "orderId faltante o inválido en metadata del PaymentIntent",
        );
    }

    const order = await Order.findById(orderId);
    if (!order) {
        throw new Error("Orden no encontrada para el PaymentIntent");
    }

    if (order.paymentStatus === "pagado") {
        return;
    }

    if (
        order.stripePaymentIntentId &&
        order.stripePaymentIntentId !== paymentIntent.id
    ) {
        throw new Error(
            `PaymentIntent no coincide. Esperado=${order.stripePaymentIntentId} Recibido=${paymentIntent.id}`,
        );
    }

    await decrementStockAtomically(order);

    order.paymentStatus = "pagado";
    order.paidAt = new Date();
    order.stripePaymentIntentId = paymentIntent.id;
    await order.save();

    await clearUserCart(order.user?.toString?.() ?? order.user);
}

router.post("/webhook", async (req, res) => {
    const sig = req.headers["stripe-signature"];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    const reqInfo = {
        path: req.originalUrl,
        method: req.method,
        contentType: safeHeader(req, "content-type"),
        hasStripeSignature: Boolean(sig),
        stripeSignaturePreview: safeHeader(req, "stripe-signature"),
        body: safeBodyInfo(req.body),
    };

    if (!webhookSecret) {
        console.error(
            "❌ Stripe webhook misconfigured: missing STRIPE_WEBHOOK_SECRET",
            reqInfo,
        );
        return res.status(500).json({
            message:
                "Falta STRIPE_WEBHOOK_SECRET en el entorno. Configura tu webhook secret (whsec_...).",
        });
    }

    let event;
    try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
        console.error("❌ Stripe webhook signature verification failed", {
            ...reqInfo,
            error: err?.message || String(err),
        });
        return res
            .status(400)
            .send(`Webhook signature verification failed: ${err.message}`);
    }

    try {
        console.log("✅ Stripe webhook received", {
            id: event.id,
            type: event.type,
            created: event.created,
            livemode: event.livemode,
        });

        switch (event.type) {
            case "payment_intent.succeeded": {
                const paymentIntent = event.data.object;
                console.log("➡️ Handling payment_intent.succeeded", {
                    eventId: event.id,
                    paymentIntentId: paymentIntent?.id,
                    orderId: paymentIntent?.metadata?.orderId,
                    purchaseCode: paymentIntent?.metadata?.purchaseCode,
                    userId: paymentIntent?.metadata?.userId,
                });
                await handlePaymentIntentSucceeded(paymentIntent);
                break;
            }
            case "payment_intent.payment_failed": {
                const paymentIntent = event.data.object;
                console.log("➡️ Handling payment_intent.payment_failed", {
                    eventId: event.id,
                    paymentIntentId: paymentIntent?.id,
                    orderId: paymentIntent?.metadata?.orderId,
                });
                await markOrderFailedByPaymentIntent(paymentIntent);
                break;
            }
            default:
                break;
        }

        res.json({ received: true });
    } catch (err) {
        console.error("❌ Error processing Stripe webhook", {
            eventId: event?.id,
            type: event?.type,
            error: err?.message || String(err),
        });

        res.status(500).json({
            message: "Error procesando webhook",
            error: err.message,
        });
    }
});

export default router;
