// 1. Import the required modules
require('dotenv').config();
const mongoose = require("mongoose");
const { OpenAI } = require("openai");
const express = require('express');
const path = require("path");
const bodyParser = require("body-parser");
const app = express();
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const Document = require('./models/Document');
const multer = require("multer");
const Interaction = require('./models/Interaction');
const EventLog = require('./models/EventLog'); // Import EventLog model
const upload = multer({ dest: "uploads/" });
const documentProcessor = require("./services/documentProcessor");
const embeddingService = require("./services/embeddingService");
const retrievalService = require("./services/retrievalService");
const confidenceCalculator = require("./services/confidenceCalculator");
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
})

app.get('/contact.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'contact.html'));
})

app.post('/api/contact', (req, res) => {
  res.json({ confirmation: 'Form submitted successfully!' });
})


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

app.post("/upload-document", upload.single("document") , async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({error: "No file uploaded"});
    }
    const processed = await documentProcessor.processDocument(req.file);

    const chunksWithEmbeddings = await embeddingService.generateEmbeddings(processed.chunks);

    await Document.create({
      filename: req.file.originalname,
      text: processed.fullText,
      chunks: chunksWithEmbeddings.map((chunk, _index) => ({
        chunkIndex: chunk.chunkIndex,
        text: chunk.text,
        embedding: chunk.embedding || []
      })),
      processingStatus: "completed"
    });

    await retrievalService.rebuildIndex();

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

app.post("/chat", async (req, res) => {
  try {
    const { participantID, input, retrievalMethod = "semantic" } = req.body;

    const topK = await retrievalService.retrieve(input, { method: retrievalMethod, topK: 3 });

    const contextText = topK.map((doc, index) => `[${index + 1}] ${doc.chunkText}`).join("\n\n");
    const ragPrompt = topK.length > 0
            ? `Use the following context to answer the user's question: \n\n${contextText}\n\nQuestion: ${input}`
            : input;

    const chatResponse = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: ragPrompt }],
      logprobs: true,
      top_logprobs: 1
    });

    const botResponse = chatResponse.choices[0].message.content.trim();
    const logprobs = chatResponse.choices[0].logprobs?.content || null;

    const confidenceMetrics = confidenceCalculator.calculate({
      retrievedDocs: topK,
      retrievalMethod,
      responseLogprobs: logprobs,
    });

    const retrievedDocuments = topK.map(doc => ({
          docName: doc.documentName,
          chunkIndex: doc.chunkIndex,
          chunkText: doc.chunkText,
          relevanceScore: doc.relevanceScore
    }));

    await new Interaction({
      userInput: input,
      botResponse,
      retrievalMethod,
      retrievedDocuments,
      confidenceMetrics
    }).save();

    res.json({ botResponse, retrievedDocuments, confidenceMetrics });
  } catch (error) {
    console.error("Error in chat:", error);
    return res.status(500).json({error: error.message});
  }
});

mongoose.connect(process.env.MONGO_URI)
    .then(async () => {
      console.log('Connected to MongoDB');
      await retrievalService.initialize();
      app.listen(PORT, () =>
          console.log(`Server running on port ${PORT}`));
    }).catch(err => console.error('Could not connect to MongoDB', err));