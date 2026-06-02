require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const mongoose = require("mongoose");
const jwt = require('jsonwebtoken');
const User = require('./models/userModel.js');
const Analysis = require('./models/analysisModel.js');
const userRoutes = require('./routes/userRoutes.js');
const adminRoutes = require('./routes/adminRoutes.js');

const app = express();
const PORT = process.env.PORT || 5000;
app.use(cors());
app.use(express.json());

const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
      next();
    } catch (error) {
      console.error(error);
      return res.status(401).json({ error: 'Not authorized, token failed' });
    }
  }
  if (!token) {
    return res.status(401).json({ error: 'Not authorized, no token' });
  }
};

app.use('/api/users', userRoutes);

const admin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

app.use('/api/admin', protect, admin, adminRoutes);
const upload = multer({ storage: multer.memoryStorage() });

const parseSuggestions = (text) => {
  if (!text || typeof text !== 'string') return [];
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-\d\.\)\s]+/, '').trim())
    .filter(Boolean);

  if (lines.length > 1) {
    return lines;
  }

  return text
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((line) => line.trim())
    .filter(Boolean);
};

app.post('/api/analyze/all', protect, upload.single('image'), async (req, res) => {
  let visualSuggestions = [];

  try {
    const imageFile = req.file;
    if (!imageFile) {
      return res.status(400).json({ error: 'Image file is required.' });
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    try {
      console.log('📤 Sending visual analysis request to Cloudflare...');
      const visualPrompt = `You are a career coach. Analyze the user in the image for a formal interview. Provide a bulleted list of 3-4 concise, constructive suggestions for improvement.

      - Address the user directly as "You".
      - Base all feedback ONLY on what is visible in the image. Do not make assumptions.`;

      const visualModel = '@cf/llava-hf/llava-1.5-7b-hf';
      const visualUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${visualModel}`;
      const visualPayload = { prompt: visualPrompt, image: [...new Uint8Array(imageFile.buffer)] };

      const visualApiResponse = await fetch(visualUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(visualPayload),
      });

      if (!visualApiResponse.ok) throw new Error('Visual API failed');
      const visualData = await visualApiResponse.json();
      const rawText = visualData?.result?.description || visualData?.result?.response || '';
      visualSuggestions = parseSuggestions(rawText);
      if (visualSuggestions.length === 0) {
        visualSuggestions = ['The AI returned no specific suggestions. Please try again.'];
      }
      console.log('📥 Received visual analysis response.');
    } catch (visualError) {
      console.error('⚠️ Error in visual analysis:', visualError.message);
      visualSuggestions = ['The AI failed to analyze the image. Please try again with better lighting.'];
    }

    const imageBase64 = imageFile.buffer.toString('base64');
    await Analysis.create({
      user: req.user._id,
      image: imageBase64,
      visualFeedback: visualSuggestions,
    });
    console.log('✅ Analysis saved to database for user:', req.user.name);

    res.json({ visualFeedback: visualSuggestions });
  } catch (error) {
    console.error('❌ Major error in visual analysis:', error);
    res.status(500).json({ error: 'Failed to process image analysis.' });
  }
});

app.get('/api/analyses/history', protect, async (req, res) => {
  try {
    const analyses = await Analysis.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(analyses);
  } catch (error) {
    console.error("❌ Error fetching history:", error);
    res.status(500).json({ error: "Failed to fetch history." });
  }
});

const createAdminUser = async () => {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@aiassistant.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin123!';
  const existingAdmin = await User.findOne({ email: adminEmail });

  if (!existingAdmin) {
    await User.create({
      name: 'Admin User',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
    });
    console.log(`✅ Admin user created: ${adminEmail}`);
  }
};

mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("✅ MongoDB connected successfully.");
    await createAdminUser();
  })
  .catch((err) => console.error("❌ MongoDB connection error:", err));

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected successfully."))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});