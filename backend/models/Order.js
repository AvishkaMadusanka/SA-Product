const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: '' },
    category: { type: String, required: true },
    flavor: { type: String, default: 'Standard' },
    weightKg: { type: Number, default: 1 },
    quantity: { type: Number, default: 1 },
    deliveryDate: { type: String, default: '' },
    deliveryAddress: { type: String, default: '' },
    specialNotes: { type: String, default: '' },
    photo: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Preparing', 'Delivered', 'Cancelled'],
      default: 'Pending',
      index: true
    },
    totalPrice: { type: Number, default: 0 }
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
    versionKey: false
  }
);

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
