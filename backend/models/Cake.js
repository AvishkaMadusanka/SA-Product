const mongoose = require('mongoose');

const cakeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['birthday', 'wedding', 'cupcakes', 'custom', 'structured', 'healthy'],
      required: true,
      index: true
    },
    price: { type: Number, default: 0 },
    image: { type: String, required: true },
    description: { type: String, default: '' },
    featured: { type: Boolean, default: false }
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
    versionKey: false
  }
);

module.exports = mongoose.models.Cake || mongoose.model('Cake', cakeSchema);
