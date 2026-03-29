// 1. Import the required modules
require('dotenv').config();
const mongoose = require("mongoose");
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch(err => console.error('Could not connect to MongoDB', err));

// TODO: Assign the `http` module to a variable
// This will allow us to create a server in Node.js

const { OpenAI } = require("openai");
const express = require('express');
const path = require("path");
const bodyParser = require("body-parser");
const app = express();
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const Document = require('./models/Document');

const PORT = process.env.PORT || 3000;

// Serves static files from the "public" folder
app.use(express.static(path.join(__dirname, 'public')));

// 3. Middleware to parse JSON data
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// TODO: create route to serve the homepage

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
})

// TODO: create route to serve the contact page

app.get('/contact.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'contact.html'));
})

// TODO: create route to serve confirmation of form submission
// Handle form submission using the fetch() API

app.post('/api/contact', (req, res) => {
  res.json({ confirmation: 'Form submitted successfully!' });
})

const Interaction = require('./models/Interaction');

app.post('/submit-prompt', async (req, res) => {
  try {
    const userInput = req.body.message;
    const chatResponse = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: userInput }],
    });
    const botResponse = chatResponse.choices[0].message.content.trim();
    const interaction = new Interaction({
      userInput: userInput,
      botResponse: botResponse,
    });
    res.json({ response: botResponse });
    await interaction.save();
  } catch (err) {
    res.status(500).json({ response: 'Error: ' + err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

const EventLog = require('./models/EventLog'); // Import EventLog model

app.post('/log-event', async (req, res) => {
  const { eventType, elementName, timestamp } = req.body;
  try {
    // Log the event to MongoDB
    const event = new EventLog({ eventType, elementName, timestamp });
    await event.save();
    res.status(200).send('Event logged successfully');
  } catch (error) {
    console.error('Error logging event:', error.message);
    res.status(500).send('Server Error');
  }
});

const multer = require("multer");
const documentProcessor = require("./services/documentProcessor");

// Save uploaded files so documentProcessor.js can read them
const upload = multer({ dest: "uploads/" });
app.post("/upload-document", upload.single("document") , async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({error: "No file uploaded"});
    }
    const processed = await documentProcessor.processDocument(req.file);
    await Document.create({
      filename: req.file.originalname,
      text: processed.fullText,
      chunks: processed.chunks.map((chunk, _index) => ({
        chunkIndex: chunk.chunkIndex,
        text: chunk.text
      })),
      processingStatus: "ready"
    });
    res.json({
      status: "ok",
      filename: req.file.originalname,
      chunkCount: processed.chunks.length
    });
  } catch (error) {
    console.error("Error uploading document:", error);
    return res.status(500).json({error: "Failed to upload document"});
  }

});

app.get("/documents", async (req, res) => {
  try {
    const docs = await Document.find({})
        .select("_id filename processingStatus processedAt")
        .sort({ processedAt: -1 });
    res.json(docs);
  } catch (error) {
    console.error("Error fetching documents:", error);
    return res.status(500).json({error: "Failed to fetch documents"});
  }

});