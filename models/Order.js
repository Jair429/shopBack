import mongoose from "mongoose";

const shippingSchema = new mongoose.Schema(
    {
        provincia: { type: String, required: true, trim: true },
        distrito: { type: String, required: true, trim: true },
        direccion: { type: String, required: true, trim: true },
    },
    { _id: false },
);

const orderItemSchema = new mongoose.Schema(
    {
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true,
        },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true, min: 0 },
        lineTotal: { type: Number, required: true, min: 0 },
    },
    { _id: false },
);

const orderSchema = new mongoose.Schema(
    {
        purchaseCode: {
            type: String,
            required: true,
            unique: true,
            index: true,
            trim: true,
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        shipping: { type: shippingSchema, required: true },

        products: {
            type: [orderItemSchema],
            required: true,
            default: [],
        },

        currency: {
            type: String,
            required: true,
            default: "pen",
            lowercase: true,
            trim: true,
        },

        totalAmount: { type: Number, required: true, min: 0 },

        paymentStatus: {
            type: String,
            enum: ["pendiente", "pagado", "fallido"],
            default: "pendiente",
            index: true,
        },

        stripePaymentIntentId: { type: String, default: null, index: true },

        createdAt: { type: Date, default: Date.now },
        paidAt: { type: Date, default: null },
    },
    { timestamps: true },
);

const Order = mongoose.model("Order", orderSchema);
export default Order;
