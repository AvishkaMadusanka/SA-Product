const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    message: { type: String, required: true },
    image: { type: String, default: 'assets/images/site/bg photo.jpg' }
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
    versionKey: false
  }
);

module.exports = mongoose.models.Feedback || mongoose.model('Feedback', feedbackSchema);
