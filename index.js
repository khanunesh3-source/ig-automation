// Instagram Comment-to-DM Automation Server
// Uses "Instagram API with Instagram Login" (no Facebook Page needed)
// Jab koi tumhare video pe "KEYWORD" wala comment karega,
// use automatically DM me link chala jayega.

require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

// ====== SETTINGS - Inhe apne hisab se badlo ======
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;       // Webhook verify ke liye koi bhi secret string
const IG_ACCESS_TOKEN = process.env.IG_ACCESS_TOKEN; // Instagram User Access Token (Instagram Login se milta hai)
const IG_USER_ID = process.env.IG_USER_ID;           // Tumhara Instagram Business/Creator Account ID
const GRAPH_HOST = 'https://graph.instagram.com';    // Instagram Login API ka apna host (Facebook Graph nahi)

const TRIGGER_KEYWORD = "link";  // Jo word comment me hoga to DM jayega

// ====== REEL-WISE LINKS ======
// Yaha har reel/post ka apna alag link set karo.
// Media ID kaise milega, uska tareeka niche "REEL KA MEDIA ID KAISE NIKALE" section me hai.
// Agar kisi reel ka ID is list me nahi hai, to DEFAULT_MESSAGE chala jayega.
const REEL_LINKS = {
  "17912345678901234": "Hey! 🙌 Yahan hai wo link jo aapne maanga: https://example.com/reel1-link",
  "17987654321098765": "Hey! 🙌 Yahan hai wo link jo aapne maanga: https://example.com/reel2-link",
  // Isi tarah aur reels add karte jao:
  // "media_id_yaha": "message yaha",
};

const DEFAULT_MESSAGE = "Hey! 🙌 Yahan hai wo link jo aapne maanga: https://example.com/default-link";
// ===================================================

// 1) Meta webhook verification (GET request) - Meta setup ke waqt ye call karega
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verified successfully.');
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// 2) Actual comment event yahan aayega (POST request)
app.post('/webhook', async (req, res) => {
  // Turant 200 bhej do, warna Meta retry karta rehta hai
  res.sendStatus(200);

  try {
    const body = req.body;

    if (body.object !== 'instagram') return;

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field === 'comments') {
          const commentData = change.value;
          const commentText = (commentData.text || '').toLowerCase();
          const commentId = commentData.id;
          const mediaId = commentData.media?.id;  // Kis reel/post pe comment hua
          const fromUsername = commentData.from?.username;

          console.log(`Naya comment from @${fromUsername} on media ${mediaId}: "${commentText}"`);

          if (commentText.includes(TRIGGER_KEYWORD)) {
            // Us specific reel ka link dhundo, nahi mila to default bhejo
            const messageToSend = REEL_LINKS[mediaId] || DEFAULT_MESSAGE;
            await sendPrivateReply(commentId, messageToSend);
          }
        }
      }
    }
  } catch (err) {
    console.error('Webhook processing error:', err.message);
  }
});

// 3) Comment ID ke basis pe us insaan ko private DM bhejna
async function sendPrivateReply(commentId, messageText) {
  const url = `${GRAPH_HOST}/v21.0/${IG_USER_ID}/messages`;

  const payload = {
    recipient: { comment_id: commentId },
    message: { text: messageText }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${IG_ACCESS_TOKEN}`
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json();

  if (data.error) {
    console.error('DM bhejne me error:', data.error.message);
  } else {
    console.log('DM successfully bheja gaya! Message ID:', data.message_id);
  }
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server chal raha hai port ${PORT} par`);
});
