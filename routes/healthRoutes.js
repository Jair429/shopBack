import express from "express";
import stripe, { verifyStripeConnection } from "../config/stripe.js";

const router = express.Router();

router.get("/", (_req, res) => {
    res.json({
        ok: true,
        service: "api",
        timestamp: new Date().toISOString(),
    });
});

router.get("/stripe", async (_req, res) => {
    try {
        if (typeof verifyStripeConnection === "function") {
            const result = await verifyStripeConnection();
            return res.json({
                ok: true,
                provider: "stripe",
                ...result,
                timestamp: new Date().toISOString(),
            });
        }

        const balance = await stripe.balance.retrieve();
        return res.json({
            ok: true,
            provider: "stripe",
            livemode: balance.livemode,
            timestamp: new Date().toISOString(),
        });
    } catch (err) {
        const message = err?.message || "Stripe connectivity test failed";
        const type = err?.type || null;
        const code = err?.code || null;

        return res.status(500).json({
            ok: false,
            provider: "stripe",
            message,
            type,
            code,
            timestamp: new Date().toISOString(),
        });
    }
});

export default router;
