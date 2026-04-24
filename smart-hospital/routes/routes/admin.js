const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Prescription = require('../models/Prescription');
const Order = require('../models/Order');
const Medicine = require('../models/Medicine');

// @route   GET /api/admin/stats
// @desc    Get dashboard statistics
router.get('/stats', async (req, res) => {
  try {
    const totalPatients = await User.countDocuments({ role: 'patient' });
    const totalAppointments = await Appointment.countDocuments();
    const totalOrders = await Order.countDocuments();
    const onlineApps = await Appointment.countDocuments({ mode: 'Online' });
    const offlineApps = await Appointment.countDocuments({ mode: 'Offline' });
    const completedApps = await Appointment.countDocuments({ status: 'Completed' });
    const pendingApps = await Appointment.countDocuments({ status: 'Pending' });
    const guestApps = await Appointment.countDocuments({ patientId: { $regex: /^GUEST/ } });

    const uniquePatients = await Appointment.distinct('patientId');
    const totalRevenue = await Order.aggregate([
      { $match: { paymentStatus: 'Paid' } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);

    res.json({
      totalPatients,
      totalAppointments,
      totalOrders,
      online: onlineApps,
      offline: offlineApps,
      completed: completedApps,
      pending: pendingApps,
      guest: guestApps,
      patientsVisited: uniquePatients.length,
      revenue: totalRevenue[0]?.total || 0
    });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   GET /api/admin/appointments
// @desc    Get all appointments with filters
router.get('/appointments', async (req, res) => {
  try {
    const { from, to } = req.query;
    let query = {};
    if (from && to) {
      query.date = { $gte: from, $lte: to };
    }
    const appointments = await Appointment.find(query).sort({ createdAt: -1 });
    res.json(appointments);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// @route   DELETE /api/admin/clear
// @desc    Clear all data
router.delete('/clear', async (req, res) => {
  try {
    await User.deleteMany({ role: { $ne: 'admin' } });
    await Appointment.deleteMany();
    await Prescription.deleteMany();
    await Order.deleteMany();
    await Medicine.deleteMany();
    res.json({ msg: 'All data cleared' });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;