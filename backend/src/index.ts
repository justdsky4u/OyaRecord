import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { initializeDatabase, executeQuery } from './services/db';
import { transcribeAudio } from './services/whisperService';
import { parseIntent } from './services/nlpService';
import { saveSale, saveInventory, saveDebt } from './services/dbOperations';
import { handleSync } from './controllers/syncController';
import { getDashboardData } from './controllers/dashboardController';

// Load environment variables
dotenv.config();

export const app = express();
const PORT = process.env.PORT || 5000;

// Setup CORS and Body Parser
app.use(cors());
app.use(express.json());

// Setup uploads folder for recording files
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.m4a';
    cb(null, `voice_${Date.now()}${ext}`);
  }
});
const upload = multer({ storage });

// 🎤 Core Endpoint 1: Speech-to-Text
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No audio file uploaded' });
    }
    const text = await transcribeAudio(req.file.path);
    // Cleanup audio file after transcription
    fs.unlink(req.file.path, () => {});
    return res.status(200).json({ success: true, text });
  } catch (error: any) {
    console.error('❌ Transcription error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 🧠 Core Endpoint 2: Intent Parsing
app.post('/api/parse', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ success: false, message: 'No text provided' });
    }
    const parsed = await parseIntent(text);
    return res.status(200).json(parsed);
  } catch (error: any) {
    console.error('❌ NLP Parsing error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 🎤🧠 Core Endpoint 3: Voice Record Pipeline (Audio -> Transcription -> Parse -> DB Save)
app.post('/api/voice-record', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No audio file uploaded' });
    }

    console.log(`🎤 Received audio file: ${req.file.originalname} (${req.file.size} bytes)`);

    // 1. Transcribe
    const text = await transcribeAudio(req.file.path);
    fs.unlink(req.file.path, () => {}); // Cleanup

    // 2. Parse Intent
    const parsed = await parseIntent(text);

    // 3. Save to Database based on intent
    let savedRecord: any = null;
    if (parsed.intent === 'sale' && parsed.data.item) {
      savedRecord = await saveSale({
        item_name: parsed.data.item,
        quantity: parsed.data.quantity || 1,
        amount: parsed.data.amount || 0
      });
    } else if (parsed.intent === 'inventory' && parsed.data.item) {
      savedRecord = await saveInventory({
        item_name: parsed.data.item,
        stock_level: parsed.data.quantity || 0,
        unit_price: parsed.data.amount || 0
      });
    } else if (parsed.intent === 'debt' && parsed.data.customer_name) {
      savedRecord = await saveDebt({
        customer_name: parsed.data.customer_name,
        amount: parsed.data.amount || 0,
        status: 'unpaid'
      });
    }

    return res.status(200).json({
      success: true,
      text,
      intent: parsed.intent,
      confidence: parsed.confidence,
      parsed_data: parsed.data,
      saved_record: savedRecord
    });

  } catch (error: any) {
    console.error('❌ Voice Recording Pipeline failed:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 📴 Core Endpoint 4: Sync Queue Replication
app.post('/api/sync', handleSync);

// 📊 Core Endpoint 5: Dashboard statistics
app.get('/api/dashboard', getDashboardData);

// Utility Inspect Endpoints
app.get('/api/sales', async (req, res) => {
  try {
    const rows = await executeQuery('SELECT * FROM sales ORDER BY transaction_date DESC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/inventory', async (req, res) => {
  try {
    const rows = await executeQuery('SELECT * FROM inventory ORDER BY item_name ASC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/debts', async (req, res) => {
  try {
    const rows = await executeQuery('SELECT * FROM debts ORDER BY created_at DESC');
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export async function startServer() {
  await initializeDatabase();
  app.listen(PORT, () => {
    console.log(`🚀 OyaREcord Backend running on http://localhost:${PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  startServer().catch(err => {
    console.error('❌ Server startup failed:', err);
  });
}
