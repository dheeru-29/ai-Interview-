const express = require('express');
const asyncHandler = require('express-async-handler');
const User = require('../models/userModel.js');
const Analysis = require('../models/analysisModel.js');

const router = express.Router();

// Admin-only routes assume protect + admin middleware are already applied.

router.get('/users', asyncHandler(async (req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 });
  res.json(users);
}));

router.get('/analyses', asyncHandler(async (req, res) => {
  const analyses = await Analysis.find().populate('user', 'name email role').sort({ createdAt: -1 });
  res.json(analyses);
}));

router.delete('/users/:id', asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  await Analysis.deleteMany({ user: user._id });
  await user.remove();

  res.json({ message: 'User and associated photos deleted successfully.' });
}));

router.delete('/analyses/:id', asyncHandler(async (req, res) => {
  const analysis = await Analysis.findById(req.params.id);
  if (!analysis) {
    return res.status(404).json({ error: 'Analysis record not found' });
  }

  const user = await User.findById(analysis.user);
  if (user) {
    user.notifications = user.notifications || [];
    user.notifications.unshift('Your photo was deleted by the admin.');
    await user.save();
  }

  await analysis.remove();
  res.json({ message: 'Photo record deleted and user notified.' });
}));

router.patch('/analyses/:id', asyncHandler(async (req, res) => {
  const analysis = await Analysis.findById(req.params.id);
  if (!analysis) {
    return res.status(404).json({ error: 'Analysis record not found' });
  }

  const { visualFeedback } = req.body;
  if (Array.isArray(visualFeedback)) {
    analysis.visualFeedback = visualFeedback;
  }

  await analysis.save();
  res.json(analysis);
}));

module.exports = router;
