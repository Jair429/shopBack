import dotenv from "dotenv";
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import cors from "cors";

import stripeWebhookRoutes from "./routes/stripeWebhookRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";

const app = express();

app.use(
    "/api/stripe",
    express.raw({ type: "application/json" }),
    stripeWebhookRoutes,
);

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) return callback(null, true);
            if (allowedOrigins.includes(origin)) return callback(null, true);

            return callback(
                new Error(
                    `CORS bloqueado para el origen: ${origin}. Permite el origen en CORS_ORIGIN.`,
                ),
            );
        },
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: false,
    }),
);

app.use(express.json());

app.use("/api/health", healthRoutes);

if (!process.env.MONGO_URI) {
    console.error(
        "❌ Missing MONGO_URI. Check your .env file in the project root.",
    );
    process.exit(1);
}

if (!process.env.JWT_SECRET) {
    console.error(
        "❌ Missing JWT_SECRET. Check your .env file in the project root.\n" +
            "   Expected something like: JWT_SECRET=some_long_random_string\n" +
            "   (No quotes, no trailing spaces.)",
    );
    process.exit(1);
}

if (!process.env.STRIPE_SECRET_KEY) {
    console.error(
        "❌ Missing STRIPE_SECRET_KEY. Check your .env file in the project root.\n" +
            "   Expected something like: STRIPE_SECRET_KEY=sk_test_...\n" +
            "   (No quotes, no trailing spaces.)",
    );
    process.exit(1);
}

if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.warn(
        "⚠️ Missing STRIPE_WEBHOOK_SECRET. Stripe webhook verification will fail.\n" +
            "   If you plan to use webhooks, set: STRIPE_WEBHOOK_SECRET=whsec_...\n",
    );
}

const { default: userRoutes } = await import("./routes/userRoutes.js");
const { default: productRoutes } = await import("./routes/productRoutes.js");
const { default: orderRoutes } = await import("./routes/orderRoutes.js");
const { default: cartRoutes } = await import("./routes/cartRoutes.js");

const { default: createDefaultAdmin } =
    await import("./utils/createDefaultAdmin.js");

app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/cart", cartRoutes);

const PORT = process.env.PORT || 5000;

mongoose
    .connect(process.env.MONGO_URI)
    .then(async () => {
        console.log("Conectado a MongoDB Atlas");
        await createDefaultAdmin();
        app.listen(PORT, () =>
            console.log(`Servidor corriendo en puerto ${PORT}`),
        );
    })
    .catch((error) => {
        console.error("❌ Error al conectar a MongoDB:", error.message);
        process.exit(1);
    });
