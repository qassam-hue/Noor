// ── 1. Stars Background ────────────────────────────────────
const canvas = document.getElementById('stars');
const ctx = canvas.getContext('2d');
let stars = [];

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function initStars() {
  stars = Array.from({ length: 160 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 1.4 + 0.2,
    base: Math.random() * 0.65 + 0.15,
    speed: Math.random() * 0.018 + 0.004,
    phase: Math.random() * Math.PI * 2,
    isGold: Math.random() > 0.85
  }));
}
initStars();

let frame = 0;
function animLoop() {
  frame++;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const g = ctx.createRadialGradient(canvas.width / 2, 0, 0, canvas.width / 2, 0, canvas.height * 0.7);
  g.addColorStop(0, 'rgba(30,58,110,0.14)');
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (const s of stars) {
    const alpha = Math.max(0.05, s.base + Math.sin(frame * s.speed + s.phase) * 0.28);
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = s.isGold
      ? `rgba(226,201,126,${alpha})`
      : `rgba(126,184,247,${alpha})`;
    ctx.fill();
  }
  requestAnimationFrame(animLoop);
}
animLoop();

// ── 2. Elements & State ────────────────────────────────────
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const menuToggleBtn = document.getElementById('menuToggleBtn');
const closeSidebarBtn = document.getElementById('closeSidebarBtn');
const newChatBtn = document.getElementById('newChatBtn');
const quickNewChatBtn = document.getElementById('quickNewChatBtn');
const chatListEl = document.getElementById('chatList');
const chatWrap = document.getElementById('chatWrap');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const favoritesBtn = document.getElementById('favoritesBtn');
const favCount = document.getElementById('favCount');
const favModal = document.getElementById('favModal');
const closeFavBtn = document.getElementById('closeFavBtn');
const favList = document.getElementById('favList');

const googleLoginBtn = document.getElementById('googleLoginBtn');
const userCard = document.getElementById('userCard');
const userAvatar = document.getElementById('userAvatar');
const userName = document.getElementById('userName');
const logoutBtn = document.getElementById('logoutBtn');

const STORAGE_CHATS = 'noor_chats_v2';
const STORAGE_FAVS = 'noor_saved_verses_v2';

let chats = JSON.parse(localStorage.getItem(STORAGE_CHATS) || '[]');
let savedVerses = JSON.parse(localStorage.getItem(STORAGE_FAVS) || '[]');
let currentChatId = chats[0]?.id || null;
let isLoading = false;
let currentAudio = null;
let currentPlayBtn = null;

// Firebase state
let fbAuth = null;
let fbDb = null;
let currentUser = null;

// ── 3. Firebase Auth & Firestore Sync ──────────────────────
function initFirebase() {
  const cfg = window.NOOR_FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey || !window.firebase) return;

  try {
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    fbAuth = firebase.auth();
    fbDb = firebase.firestore();

    fbAuth.onAuthStateChanged(async (user) => {
      currentUser = user;
      if (user) {
        googleLoginBtn.hidden = true;
        userCard.hidden = false;
        userName.textContent = user.displayName || user.email;
        userAvatar.src = user.photoURL || '';
        await loadFromCloud();
      } else {
        googleLoginBtn.hidden = false;
        userCard.hidden = true;
      }
    });
  } catch (e) {
    console.error('Firebase init error:', e);
  }
}

async function saveToCloud() {
  localStorage.setItem(STORAGE_CHATS, JSON.stringify(chats));
  localStorage.setItem(STORAGE_FAVS, JSON.stringify(savedVerses));
  if (!fbDb || !currentUser) return;
  try {
    await fbDb.collection('users').doc(currentUser.uid).set(
      { chats: chats.slice(0, 30), savedVerses, updatedAt: Date.now() },
      { merge: true }
    );
  } catch (e) {
    console.error('Cloud save error:', e);
  }
}

async function loadFromCloud() {
  if (!fbDb || !currentUser) return;
  try {
    const doc = await fbDb.collection('users').doc(currentUser.uid).get();
    if (doc.exists) {
      const data = doc.data();
      if (Array.isArray(data.chats) && data.chats.length > 0) {
        chats = data.chats;
        currentChatId = chats[0].id;
      }
      if (Array.isArray(data.savedVerses)) {
        savedVerses = data.savedVerses;
      }
      localStorage.setItem(STORAGE_CHATS, JSON.stringify(chats));
      localStorage.setItem(STORAGE_FAVS, JSON.stringify(savedVerses));
      renderChatList();
      updateFavBadge();
      await loadChatMessages(currentChatId);
    } else if (chats.length > 0 || savedVerses.length > 0) {
      await saveToCloud();
    }
  } catch (e) {
    console.error('Cloud load error:', e);
  }
}

googleLoginBtn.addEventListener('click', async () => {
  if (!fbAuth) {
    alert('لتفعيل تسجيل الدخول بـ Google، أضف إعدادات Firebase الخاصة بك في ملف firebase-config.js ثم أعد النشر.');
    return;
  }
  const provider = new firebase.auth.GoogleAuthProvider();
  try {
    await fbAuth.signInWithPopup(provider);
  } catch (e) {
    console.error(e);
  }
});

logoutBtn.addEventListener('click', async () => {
  if (fbAuth) await fbAuth.signOut();
});

// ── 4. Audio Player ────────────────────────────────────────
function toggleAudio(url, btn) {
  if (!url) return;
  stopSpeech();

  if (currentAudio && currentPlayBtn === btn) {
    currentAudio.pause();
    currentAudio = null;
    btn.classList.remove('playing');
    btn.textContent = '▶ استماع';
    currentPlayBtn = null;
    return;
  }

  if (currentAudio) {
    currentAudio.pause();
    if (currentPlayBtn) {
      currentPlayBtn.classList.remove('playing');
      currentPlayBtn.textContent = '▶ استماع';
    }
  }

  const audio = new Audio(url);
  currentAudio = audio;
  currentPlayBtn = btn;
  btn.classList.add('playing');
  btn.textContent = '⏸ إيقاف';

  audio.play().catch(() => {
    btn.classList.remove('playing');
    btn.textContent = '▶ استماع';
  });

  audio.onended = () => {
    btn.classList.remove('playing');
    btn.textContent = '▶ استماع';
    currentAudio = null;
    currentPlayBtn = null;
  };
}


// ── 4b. Arabic Text-to-Speech (Web Speech API) ─────────────
let activeSpeakBtn = null;
let speechChunks = [];
let speechIndex = 0;

function stopSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  speechChunks = [];
  speechIndex = 0;
  if (activeSpeakBtn) {
    activeSpeakBtn.classList.remove('playing');
    activeSpeakBtn.textContent = '🔊 استماع للرد';
    activeSpeakBtn = null;
  }
}

function getArabicVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ar-sa')) ||
    voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ar')) ||
    null
  );
}

function cleanTextForSpeech(rawText) {
  return rawText
    .replace(/\[\[QURAN:\d+:\d+\]\]/g, '')
    .replace(/[#*_>`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoSpeechChunks(text, maxLen = 180) {
  const sentences = text.split(/(?<=[.!؟،\n])\s+/);
  const chunks = [];
  let buf = '';
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > maxLen && buf) {
      chunks.push(buf.trim());
      buf = s;
    } else {
      buf = (buf + ' ' + s).trim();
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks;
}

function speakNextChunk(btn) {
  if (!activeSpeakBtn || activeSpeakBtn !== btn || speechIndex >= speechChunks.length) {
    stopSpeech();
    return;
  }
  const utter = new SpeechSynthesisUtterance(speechChunks[speechIndex]);
  utter.lang = 'ar-SA';
  utter.rate = 0.96;
  const voice = getArabicVoice();
  if (voice) utter.voice = voice;

  utter.onend = () => {
    speechIndex++;
    speakNextChunk(btn);
  };
  utter.onerror = () => {
    stopSpeech();
  };

  window.speechSynthesis.speak(utter);
}

function toggleSpeak(encodedText, btn) {
  if (!('speechSynthesis' in window)) {
    alert('متصفحك لا يدعم القراءة الصوتية.');
    return;
  }

  if (activeSpeakBtn === btn) {
    stopSpeech();
    return;
  }

  // Stop any Quran audio first
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
    if (currentPlayBtn) {
      currentPlayBtn.classList.remove('playing');
      currentPlayBtn.textContent = '▶ استماع';
      currentPlayBtn = null;
    }
  }

  stopSpeech();

  const text = cleanTextForSpeech(decodeURIComponent(encodedText));
  if (!text) return;

  speechChunks = splitIntoSpeechChunks(text);
  speechIndex = 0;
  activeSpeakBtn = btn;
  btn.classList.add('playing');
  btn.textContent = '⏹ إيقاف القراءة';

  speakNextChunk(btn);
}

if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
}

// ── 5. Verified Quran Fetcher (AlQuran.cloud) ──────────────
async function fetchVerifiedAyah(surah, ayah) {
  const key = `${surah}:${ayah}`;
  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/ayah/${key}/editions/quran-uthmani,ar.alafasy`
    );
    const json = await res.json();
    if (json.code !== 200 || !json.data) return null;

    const textData = json.data[0];
    const audioData = json.data[1];
    return {
      key,
      text: textData.text,
      surahName: textData.surah.name,
      numberInSurah: textData.numberInSurah,
      audio: audioData.audio
    };
  } catch {
    return null;
  }
}

function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function renderAIContent(rawText) {
  const regex = /\[\[QURAN:(\d+):(\d+)\]\]/g;
  const matches = [...rawText.matchAll(regex)];
  const verseMap = new Map();

  await Promise.all(
    matches.map(async (m) => {
      const tag = m[0];
      if (!verseMap.has(tag)) {
        const data = await fetchVerifiedAyah(m[1], m[2]);
        verseMap.set(tag, data);
      }
    })
  );

  let safe = escapeHTML(rawText);
  safe = safe.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  for (const [tag, data] of verseMap.entries()) {
    const escapedTag = escapeHTML(tag);
    if (data) {
      const isFav = savedVerses.some((v) => v.key === data.key);
      const card = `
        <div class="verse-block" data-key="${data.key}">
          <div class="verse-text">﴿ ${data.text} ﴾</div>
          <div class="verse-footer">
            <span class="verse-ref">${data.surahName} · آية ${data.numberInSurah}</span>
            <div class="verse-tools">
              <button class="v-btn play-btn" data-audio="${data.audio}">▶ استماع</button>
              <button class="v-btn fav-btn"
                data-key="${data.key}"
                data-text="${encodeURIComponent(data.text)}"
                data-ref="${encodeURIComponent(`${data.surahName} · آية ${data.numberInSurah}`)}"
                data-audio="${data.audio}">
                ${isFav ? '★ محفوظة' : '☆ حفظ'}
              </button>
              <button class="v-btn copy-btn" data-copy="${encodeURIComponent(`﴿ ${data.text} ﴾ (${data.surahName} - ${data.numberInSurah})`)}">نسخ</button>
            </div>
          </div>
        </div>`;
      safe = safe.replaceAll(escapedTag, card);
    } else {
      safe = safe.replaceAll(escapedTag, '');
    }
  }

  const formattedBlocks = safe
    .split(/\n\n+/)
    .map((rawBlock) => {
      const block = rawBlock.trim();
      if (!block) return '';
      if (block.startsWith('<div class="verse-block"')) return block;
      if (block.startsWith('### ')) {
        return `<h3>${block.slice(4).trim()}</h3>`;
      }
      if (block.startsWith('## ')) {
        return `<h3>${block.slice(3).trim()}</h3>`;
      }
      if (block.startsWith('&gt; ')) {
        const quoteText = block
          .split('\n')
          .map((l) => l.replace(/^&gt;\s?/, ''))
          .join('<br>');
        return `<blockquote>${quoteText}</blockquote>`;
      }
      const lines = block.split('\n');
      if (lines.every((l) => /^[-*•]\s+/.test(l.trim()))) {
        const items = lines
          .map((l) => `<li>${l.trim().replace(/^[-*•]\s+/, '')}</li>`)
          .join('');
        return `<ul>${items}</ul>`;
      }
      if (lines.every((l) => /^\d+[.)]\s+/.test(l.trim()))) {
        const items = lines
          .map((l) => `<li>${l.trim().replace(/^\d+[.)]\s+/, '')}</li>`)
          .join('');
        return `<ol>${items}</ol>`;
      }
      return `<p>${block.replace(/\n/g, '<br>')}</p>`;
    })
    .join('');

  const encodedSpeech = encodeURIComponent(rawText);
  const plainCopy = encodeURIComponent(cleanTextForSpeech(rawText));

  return `${formattedBlocks}
    <div class="msg-actions">
      <button class="msg-action-btn speak-btn" data-speak="${encodedSpeech}">🔊 استماع للرد</button>
      <button class="msg-action-btn copy-reply-btn" data-copy="${plainCopy}">نسخ الرد</button>
    </div>`;
}

// ── 6. Multi-Chat Management ───────────────────────────────
function getCurrentChat() {
  return chats.find((c) => c.id === currentChatId) || null;
}

function createNewChat() {
  if (currentAudio) currentAudio.pause();
  stopSpeech();
  currentChatId = null;
  renderWelcome();
  renderChatList();
  closeMobileSidebar();
}

function renderWelcome() {
  chatWrap.innerHTML = `
    <div class="welcome" id="welcome">
      <div class="welcome-moon"><img src="logo-icon.png" alt="نور"></div>
      <h2>أهلاً بك في نور</h2>
      <p>
        مرحباً، أنا هنا لأكون معك.<br>
        فضفض لي بما تشعر به، أو اسألني في القرآن والعقيدة والحديث والسيرة النبوية.
      </p>
      <div class="suggestions">
        <button class="suggestion-btn" onclick="sendSuggestion(this)">احكيلي قصة من السيرة ترفع معنوياتي</button>
        <button class="suggestion-btn" onclick="sendSuggestion(this)">اشرحلي معنى التوكل في العقيدة</button>
        <button class="suggestion-btn" onclick="sendSuggestion(this)">أشعر بتعب وضيق وأحتاج طمأنينة</button>
        <button class="suggestion-btn" onclick="sendSuggestion(this)">اذكر لي حديثاً صحيحاً عن الصبر</button>
      </div>
    </div>`;
}

function renderChatList() {
  if (chats.length === 0) {
    chatListEl.innerHTML = '<div class="empty-chats">لا توجد محادثات بعد 🌙</div>';
    return;
  }

  chatListEl.innerHTML = chats
    .map(
      (c) => `
      <div class="chat-item ${c.id === currentChatId ? 'active' : ''}" data-chat-id="${c.id}">
        <span class="chat-item-title">${escapeHTML(c.title)}</span>
        <button class="chat-del-btn" data-del-id="${c.id}" title="حذف">🗑</button>
      </div>`
    )
    .join('');
}

async function loadChatMessages(chatId) {
  const chat = chats.find((c) => c.id === chatId);
  if (!chat || chat.messages.length === 0) {
    renderWelcome();
    return;
  }
  chatWrap.innerHTML = '';
  for (const m of chat.messages) {
    if (m.role === 'user') {
      appendMessage('user', m.content);
    } else {
      const html = await renderAIContent(m.content);
      appendMessage('ai', html, true);
    }
  }
}

function appendMessage(role, content, isHTML = false) {
  const w = document.getElementById('welcome');
  if (w) w.remove();

  const wrap = document.createElement('div');
  wrap.className = `msg ${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  if (role === 'user') {
    avatar.textContent = '🙂';
  } else {
    avatar.innerHTML = '<img src="logo-icon.png" alt="نور">';
  }

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (isHTML) bubble.innerHTML = content;
  else bubble.textContent = content;

  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  chatWrap.appendChild(wrap);
  chatWrap.scrollTop = chatWrap.scrollHeight;
}

function showTyping() {
  const wrap = document.createElement('div');
  wrap.className = 'msg ai';
  wrap.id = 'typing-indicator';
  wrap.innerHTML = `<div class="avatar"><img src="logo-icon.png" alt="نور"></div><div class="bubble typing"><span></span><span></span><span></span></div>`;
  chatWrap.appendChild(wrap);
  chatWrap.scrollTop = chatWrap.scrollHeight;
}

function removeTyping() {
  const t = document.getElementById('typing-indicator');
  if (t) t.remove();
}

// ── 7. Favorites ───────────────────────────────────────────
function updateFavBadge() {
  if (savedVerses.length > 0) {
    favCount.hidden = false;
    favCount.textContent = savedVerses.length;
  } else {
    favCount.hidden = true;
  }
}

function toggleFavorite(verseObj, btn) {
  const idx = savedVerses.findIndex((v) => v.key === verseObj.key);
  if (idx >= 0) {
    savedVerses.splice(idx, 1);
    if (btn) btn.textContent = '☆ حفظ';
  } else {
    savedVerses.unshift(verseObj);
    if (btn) btn.textContent = '★ محفوظة';
  }
  updateFavBadge();
  saveToCloud();
}

function renderFavoritesModal() {
  if (savedVerses.length === 0) {
    favList.innerHTML = '<div class="empty-fav">لم تحفظ أي آية بعد. اضغط على "☆ حفظ" بجانب أي آية لتعود إليها متى شئت 🌙</div>';
    return;
  }
  favList.innerHTML = savedVerses
    .map(
      (v) => `
      <div class="verse-block">
        <div class="verse-text">﴿ ${v.text} ﴾</div>
        <div class="verse-footer">
          <span class="verse-ref">${v.ref}</span>
          <div class="verse-tools">
            <button class="v-btn play-btn" data-audio="${v.audio}">▶ استماع</button>
            <button class="v-btn remove-fav-btn" data-key="${v.key}">حذف</button>
          </div>
        </div>
      </div>`
    )
    .join('');
}

// ── 8. Send Message ────────────────────────────────────────
async function sendMessage(text) {
  const msg = text || userInput.value.trim();
  if (!msg || isLoading) return;

  let chat = getCurrentChat();
  if (!chat) {
    chat = {
      id: 'chat_' + Date.now(),
      title: msg.length > 32 ? msg.slice(0, 32) + '...' : msg,
      updatedAt: Date.now(),
      messages: []
    };
    chats.unshift(chat);
    currentChatId = chat.id;
    renderChatList();
  }

  appendMessage('user', msg);

  if (!text) {
    userInput.value = '';
    userInput.style.height = 'auto';
  }

  sendBtn.disabled = true;
  isLoading = true;

  chat.messages.push({ role: 'user', content: msg });
  chat.updatedAt = Date.now();
  saveToCloud();
  showTyping();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history: chat.messages })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Connection error');

    chat.messages.push({ role: 'assistant', content: data.reply });
    chat.updatedAt = Date.now();
    saveToCloud();

    const html = await renderAIContent(data.reply);
    removeTyping();
    appendMessage('ai', html, true);
  } catch (err) {
    removeTyping();
    appendMessage('ai', 'عذراً، حدث خطأ مؤقت في الاتصال. تأكد من مفتاح GEMINI_API_KEY وحاول مرة أخرى 🌙');
  } finally {
    isLoading = false;
    sendBtn.disabled = !userInput.value.trim();
  }
}

window.sendSuggestion = function (btn) {
  sendMessage(btn.textContent.trim());
};

// ── 9. Sidebar & Global Click Listeners ────────────────────
function closeMobileSidebar() {
  sidebar.classList.remove('open');
  sidebarOverlay.hidden = true;
}

menuToggleBtn.addEventListener('click', () => {
  if (window.innerWidth <= 768) {
    sidebar.classList.toggle('open');
    sidebarOverlay.hidden = !sidebar.classList.contains('open');
  } else {
    sidebar.classList.toggle('collapsed');
  }
});

closeSidebarBtn.addEventListener('click', closeMobileSidebar);
sidebarOverlay.addEventListener('click', closeMobileSidebar);

newChatBtn.addEventListener('click', createNewChat);
quickNewChatBtn.addEventListener('click', createNewChat);

userInput.addEventListener('input', () => {
  userInput.style.height = 'auto';
  userInput.style.height = Math.min(userInput.scrollHeight, 130) + 'px';
  sendBtn.disabled = !userInput.value.trim() || isLoading;
});

userInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (!sendBtn.disabled) sendMessage();
  }
});

favoritesBtn.addEventListener('click', () => {
  renderFavoritesModal();
  favModal.hidden = false;
  closeMobileSidebar();
});

closeFavBtn.addEventListener('click', () => (favModal.hidden = true));
favModal.addEventListener('click', (e) => {
  if (e.target === favModal) favModal.hidden = true;
});

document.addEventListener('click', async (e) => {
  const delBtn = e.target.closest('.chat-del-btn');
  if (delBtn) {
    e.stopPropagation();
    const id = delBtn.dataset.delId;
    chats = chats.filter((c) => c.id !== id);
    if (currentChatId === id) {
      currentChatId = chats[0]?.id || null;
      await loadChatMessages(currentChatId);
    }
    renderChatList();
    saveToCloud();
    return;
  }

  const chatItem = e.target.closest('.chat-item');
  if (chatItem) {
    stopSpeech();
    currentChatId = chatItem.dataset.chatId;
    renderChatList();
    await loadChatMessages(currentChatId);
    closeMobileSidebar();
    return;
  }

  const playBtn = e.target.closest('.play-btn');
  if (playBtn) {
    toggleAudio(playBtn.dataset.audio, playBtn);
    return;
  }

  const speakBtn = e.target.closest('.speak-btn');
  if (speakBtn) {
    toggleSpeak(speakBtn.dataset.speak, speakBtn);
    return;
  }

  const copyReplyBtn = e.target.closest('.copy-reply-btn');
  if (copyReplyBtn) {
    navigator.clipboard.writeText(decodeURIComponent(copyReplyBtn.dataset.copy));
    copyReplyBtn.textContent = '✓ تم النسخ';
    setTimeout(() => (copyReplyBtn.textContent = 'نسخ الرد'), 1500);
    return;
  }

  const favBtn = e.target.closest('.fav-btn');
  if (favBtn) {
    toggleFavorite(
      {
        key: favBtn.dataset.key,
        text: decodeURIComponent(favBtn.dataset.text),
        ref: decodeURIComponent(favBtn.dataset.ref),
        audio: favBtn.dataset.audio
      },
      favBtn
    );
    return;
  }

  const copyBtn = e.target.closest('.copy-btn');
  if (copyBtn) {
    navigator.clipboard.writeText(decodeURIComponent(copyBtn.dataset.copy));
    copyBtn.textContent = '✓ تم النسخ';
    setTimeout(() => (copyBtn.textContent = 'نسخ'), 1500);
    return;
  }

  const removeFav = e.target.closest('.remove-fav-btn');
  if (removeFav) {
    savedVerses = savedVerses.filter((v) => v.key !== removeFav.dataset.key);
    updateFavBadge();
    renderFavoritesModal();
    saveToCloud();
  }
});

// ── 10. Boot ───────────────────────────────────────────────
initFirebase();
updateFavBadge();
renderChatList();
if (currentChatId) {
  loadChatMessages(currentChatId);
}
