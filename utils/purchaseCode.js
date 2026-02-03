import crypto from "crypto";

export function generatePurchaseCode(prefix = "ORD") {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const datePart = `${yyyy}${mm}${dd}`;

    const rand = crypto.randomBytes(4).toString("hex").toUpperCase();

    return `${prefix}-${datePart}-${rand}`;
}

export function generatePurchaseCodeLong(prefix = "ORD") {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const datePart = `${yyyy}${mm}${dd}`;

    const rand = crypto.randomBytes(6).toString("hex").toUpperCase();

    return `${prefix}-${datePart}-${rand}`;
}
