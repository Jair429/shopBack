import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Stripe from "stripe";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const STRIPE_SECRET_KEY = (process.env.STRIPE_SECRET_KEY || "").trim();

if (!STRIPE_SECRET_KEY) {
    throw new Error(
        "Missing STRIPE_SECRET_KEY. Set it in your .env (example: STRIPE_SECRET_KEY=sk_test_...).",
    );
}

const stripe = new Stripe(STRIPE_SECRET_KEY, {
    apiVersion: "2022-11-15",
});

export async function verifyStripeConnection() {
    const balance = await stripe.balance.retrieve();
    return {
        ok: true,
        livemode: balance.livemode,
    };
}

export default stripe;
