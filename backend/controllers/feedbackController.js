const { readData, writeData, isMongoConnected } = require('../config/db');
const { uploadImageIfNeeded } = require('../config/cloudinary');
const Feedback = require('../models/Feedback');

const FEEDBACK_FILE = 'feedback.json';

// Get all feedback reviews
const getAllFeedback = async (req, res) => {
  try {
    const feedback = isMongoConnected()
      ? await Feedback.find().sort({ createdAt: -1 }).lean()
      : readData(FEEDBACK_FILE);

    res.json({ success: true, count: feedback.length, data: feedback });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error retrieving feedback', error: error.message });
  }
};

// Create customer feedback review
const createFeedback = async (req, res) => {
  try {
    const { name, rating, message, image } = req.body;

    if (!name || !message) {
      return res.status(400).json({ success: false, message: 'Name and feedback message are required' });
    }

    const uploadedImage = await uploadImageIfNeeded(
      image || 'assets/images/site/bg photo.jpg',
      'sa-product/feedback'
    );

    const newFeedbackData = {
      id: 'fb-' + Date.now(),
      name,
      rating: Number(rating) || 5,
      message,
      image: uploadedImage,
      createdAt: new Date().toISOString()
    };

    if (isMongoConnected()) {
      const created = await Feedback.create(newFeedbackData);
      return res.status(201).json({ success: true, message: 'Feedback submitted successfully', data: created });
    }

    const feedback = readData(FEEDBACK_FILE);
    feedback.unshift(newFeedbackData);
    writeData(FEEDBACK_FILE, feedback);

    res.status(201).json({ success: true, message: 'Feedback submitted successfully', data: newFeedbackData });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to submit feedback', error: error.message });
  }
};

// Delete feedback (Admin)
const deleteFeedback = async (req, res) => {
  try {
    if (isMongoConnected()) {
      const deleted = await Feedback.findOneAndDelete({ id: req.params.id }).lean();
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Feedback item not found' });
      }
      return res.json({ success: true, message: 'Feedback removed successfully' });
    }

    const feedback = readData(FEEDBACK_FILE);
    const filtered = feedback.filter(f => f.id !== req.params.id);

    if (feedback.length === filtered.length) {
      return res.status(404).json({ success: false, message: 'Feedback item not found' });
    }

    writeData(FEEDBACK_FILE, filtered);
    res.json({ success: true, message: 'Feedback removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete feedback', error: error.message });
  }
};

module.exports = {
  getAllFeedback,
  createFeedback,
  deleteFeedback
};
