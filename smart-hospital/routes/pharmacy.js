const express = require('express');
const router = express.Router();
const Medicine = require('../models/Medicine');
const Order = require('../models/Order');

function generateId(prefix) {
  return prefix + Math.random().toString(36).substr(2, 6).toUpperCase();
}

// @route   GET /api/pharmacy/medicines
// @desc    Get all medicines
router.get('/medicines', async (req, res) => {
  try {
    const medicines = await Medicine.find();
    res.json(medicines);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   POST /api/pharmacy/medicines
// @desc    Add new medicine (admin/pharmacy only)
router.post('/medicines', async (req, res) => {
  try {
    const { name, category, price, stock, image, description } = req.body;
    const medicine = new Medicine({
      medicineId: generateId('MED'),
      name,
      category,
      price,
      stock,
      image,
      description
    });
    await medicine.save();
    res.json(medicine);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   POST /api/pharmacy/orders
// @desc    Create order
router.post('/orders', async (req, res) => {
  try {
    const { userId, items, total, shippingAddress } = req.body;
    const order = new Order({
      orderId: generateId('ORD'),
      userId,
      items,
      total,
      shippingAddress,
      paymentStatus: 'Paid'
    });
    await order.save();

    // Update stock
    for (const item of items) {
      await Medicine.findOneAndUpdate(
        { medicineId: item.medicineId },
        { $inc: { stock: -item.quantity } }
      );
    }

    res.json(order);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET /api/pharmacy/orders
// @desc    Get all orders
router.get('/orders', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET /api/pharmacy/orders/:userId
// @desc    Get orders by user
router.get('/orders/user/:userId', async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.params.userId }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;