import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
    {
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true,
        },
        quantity: {
            type: Number,
            required: true,
            min: 1,
            default: 1,
        },
    },
    { _id: false },
);

const shippingSchema = new mongoose.Schema(
    {
        provincia: { type: String, trim: true, default: "" },
        distrito: { type: String, trim: true, default: "" },
        direccion: { type: String, trim: true, default: "" },
    },
    { _id: false },
);

const cartSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true,
        },
        items: {
            type: [cartItemSchema],
            default: [],
        },
        shipping: {
            type: shippingSchema,
            default: () => ({}),
        },
        updatedAt: { type: Date, default: Date.now },
    },
    { timestamps: true },
);

cartSchema.pre("save", function (next) {
    this.updatedAt = new Date();
    next();
});

const Cart = mongoose.model("Cart", cartSchema);
export default Cart;
