const { readData, writeData, isMongoConnected } = require('../config/db');
const { uploadImageIfNeeded } = require('../config/cloudinary');
const Order = require('../models/Order');

const ORDERS_FILE = 'orders.json';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Get all orders (Admin)
const getAllOrders = async (req, res) => {
  try {
    const { status, category } = req.query;

    if (isMongoConnected()) {
      const filter = {};
      if (typeof status === 'string' && status.trim()) {
        filter.status = new RegExp(`^${escapeRegex(status.trim())}$`, 'i');
      }
      if (typeof category === 'string' && category.trim()) {
        filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
      }
      const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
      return res.json({ success: true, count: orders.length, data: orders });
    }

    let orders = readData(ORDERS_FILE);
    if (status) {
      orders = orders.filter(o => o.status && o.status.toLowerCase() === status.toLowerCase());
    }
    if (category) {
      orders = orders.filter(o => o.category && o.category.toLowerCase() === category.toLowerCase());
    }

    res.json({ success: true, count: orders.length, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error retrieving orders', error: error.message });
  }
};

// Get single order
const getOrderById = async (req, res) => {
  try {
    const order = isMongoConnected()
      ? await Order.findOne({ id: req.params.id }).lean()
      : readData(ORDERS_FILE).find(o => o.id === req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// Create new customer order (User Side)
const createOrder = async (req, res) => {
  try {
    const {
      customerName,
      phone,
      email,
      category,
      flavor,
      weightKg,
      quantity,
      deliveryDate,
      deliveryAddress,
      specialNotes,
      photo
    } = req.body;

    if (!customerName || !phone || !category) {
      return res.status(400).json({
        success: false,
        message: 'Customer name, phone number, and cake category are required.'
      });
    }

    const uploadedPhoto = await uploadImageIfNeeded(photo || '', 'sa-product/orders');

    const newOrderData = {
      id: 'ord-' + Date.now(),
      customerName,
      phone,
      email: email || '',
      category,
      flavor: flavor || 'Standard',
      weightKg: weightKg ? Number(weightKg) : null,
      quantity: quantity ? Number(quantity) : 1,
      deliveryDate: deliveryDate || '',
      deliveryAddress: deliveryAddress || '',
      specialNotes: specialNotes || '',
      photo: uploadedPhoto,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };

    if (isMongoConnected()) {
      const created = await Order.create(newOrderData);
      return res.status(201).json({
        success: true,
        message: 'Cake order placed successfully!',
        data: created
      });
    }

    const orders = readData(ORDERS_FILE);
    orders.unshift(newOrderData);
    writeData(ORDERS_FILE, orders);

    res.status(201).json({
      success: true,
      message: 'Cake order placed successfully!',
      data: newOrderData
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to place order', error: error.message });
  }
};

// Update order status (Admin)
const updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (isMongoConnected()) {
      const updated = await Order.findOneAndUpdate(
        { id: req.params.id },
        { ...(status ? { status } : {}), updatedAt: new Date() },
        { new: true }
      ).lean();

      if (!updated) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }
      return res.json({ success: true, message: 'Order status updated', data: updated });
    }

    const orders = readData(ORDERS_FILE);
    const index = orders.findIndex(o => o.id === req.params.id);

    if (index === -1) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    orders[index].status = status || orders[index].status;
    orders[index].updatedAt = new Date().toISOString();
    writeData(ORDERS_FILE, orders);

    res.json({ success: true, message: 'Order status updated', data: orders[index] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update order', error: error.message });
  }
};

// Delete order (Admin)
const deleteOrder = async (req, res) => {
  try {
    if (isMongoConnected()) {
      const deleted = await Order.findOneAndDelete({ id: req.params.id }).lean();
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }
      return res.json({ success: true, message: 'Order deleted successfully' });
    }

    const orders = readData(ORDERS_FILE);
    const filtered = orders.filter(o => o.id !== req.params.id);

    if (orders.length === filtered.length) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    writeData(ORDERS_FILE, filtered);
    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete order', error: error.message });
  }
};

module.exports = {
  getAllOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  deleteOrder
};
