const { readData, writeData, isMongoConnected } = require('../config/db');
const { uploadImageIfNeeded } = require('../config/cloudinary');
const Cake = require('../models/Cake');

const CAKES_FILE = 'cakes.json';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Get all cakes (with optional category filter)
const getAllCakes = async (req, res) => {
  try {
    const { category } = req.query;

    if (isMongoConnected()) {
      const filter =
        typeof category === 'string' && category.trim()
          ? { category: new RegExp(`^${escapeRegex(category.trim())}$`, 'i') }
          : {};
      const cakes = await Cake.find(filter).sort({ createdAt: -1 }).lean();
      return res.json({ success: true, count: cakes.length, data: cakes });
    }

    let cakes = readData(CAKES_FILE);
    if (category) {
      cakes = cakes.filter(
        c => c.category && c.category.toLowerCase() === category.toLowerCase()
      );
    }

    res.json({ success: true, count: cakes.length, data: cakes });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error retrieving cakes', error: error.message });
  }
};

// Get single cake by ID
const getCakeById = async (req, res) => {
  try {
    const cake = isMongoConnected()
      ? await Cake.findOne({ id: req.params.id }).lean()
      : readData(CAKES_FILE).find(c => c.id === req.params.id);

    if (!cake) {
      return res.status(404).json({ success: false, message: 'Cake not found' });
    }

    res.json({ success: true, data: cake });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// Create new cake (Admin)
const createCake = async (req, res) => {
  try {
    const { title, category, price, image, description, featured } = req.body;

    if (!title || !category) {
      return res.status(400).json({ success: false, message: 'Title and category are required' });
    }

    const uploadedImage = await uploadImageIfNeeded(
      image || 'assets/images/site/bg photo.jpg',
      'sa-product/cakes'
    );

    const newCakeData = {
      id: 'cake-' + Date.now(),
      title,
      category,
      price: Number(price) || 0,
      image: uploadedImage,
      description: description || '',
      featured: Boolean(featured),
      createdAt: new Date().toISOString()
    };

    if (isMongoConnected()) {
      const created = await Cake.create(newCakeData);
      return res.status(201).json({ success: true, message: 'Cake added successfully', data: created });
    }

    const cakes = readData(CAKES_FILE);
    cakes.push(newCakeData);
    writeData(CAKES_FILE, cakes);

    res.status(201).json({ success: true, message: 'Cake added successfully', data: newCakeData });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create cake', error: error.message });
  }
};

// Delete cake by ID (Admin)
const deleteCake = async (req, res) => {
  try {
    if (isMongoConnected()) {
      const deleted = await Cake.findOneAndDelete({ id: req.params.id }).lean();
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Cake not found' });
      }
      return res.json({ success: true, message: 'Cake deleted successfully' });
    }

    const cakes = readData(CAKES_FILE);
    const filtered = cakes.filter(c => c.id !== req.params.id);

    if (cakes.length === filtered.length) {
      return res.status(404).json({ success: false, message: 'Cake not found' });
    }

    writeData(CAKES_FILE, filtered);
    res.json({ success: true, message: 'Cake deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete cake', error: error.message });
  }
};

module.exports = {
  getAllCakes,
  getCakeById,
  createCake,
  deleteCake
};
