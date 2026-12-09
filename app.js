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
const chatListEl = document.getElementById('chatList');
const chatWrap = document.getElementById('chatWrap');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const favoritesBtn = document.getElementById('favoritesBtn');
const favCount = document.getElementById('favCount');
const favModal = document.getElementById('favModal');
const closeFavBtn = document.getElementById('closeFavBtn');
const favList = document.getElementById('favList');
const toggleSearchBtn = document.getElementById('toggleSearchBtn');
const sidebarSearchWrap = document.getElementById('sidebarSearchWrap');
const chatSearchInput = document.getElementById('chatSearchInput');
const addBookQuickBtn = document.getElementById('addBookQuickBtn');
let chatSearchQuery = '';
const booksBtn = document.getElementById('booksBtn');
const booksCount = document.getElementById('booksCount');
const addBookModal = document.getElementById('addBookModal');
const closeAddBookBtn = document.getElementById('closeAddBookBtn');
const booksModal = document.getElementById('booksModal');
const closeBooksBtn = document.getElementById('closeBooksBtn');
const bookFileInput = document.getElementById('bookFileInput');
const uploadBookBtn = document.getElementById('uploadBookBtn');
const uploadStatus = document.getElementById('uploadStatus');
const toggleManualBookBtn = document.getElementById('toggleManualBookBtn');
const manualBookForm = document.getElementById('manualBookForm');
const manualBookTitle = document.getElementById('manualBookTitle');
const manualBookContent = document.getElementById('manualBookContent');
const cancelManualBtn = document.getElementById('cancelManualBtn');
const customBooksList = document.getElementById('customBooksList');
const defaultBooksList = document.getElementById('defaultBooksList');
const activeBooksBar = document.getElementById('activeBooksBar');
const activeBooksPill = document.getElementById('activeBooksPill');
const activeBooksText = document.getElementById('activeBooksText');

const STORAGE_CUSTOM_BOOKS = 'noor_custom_books_v1';
const STORAGE_DEFAULT_BOOKS = 'noor_default_books_v1';

const DEFAULT_REFERENCES_SEED = [
  { id: 'bukhari_muslim', title: 'صحيح البخاري ومسلم', category: 'الحديث الشريف', enabled: true },
  { id: 'ibn_kathir_saadi', title: 'تفسير ابن كثير وتفسير السعدي', category: 'التفسير', enabled: true },
  { id: 'riyad_nawawi', title: 'رياض الصالحين والأربعين النووية', category: 'الرقائق والحديث', enabled: true },
  { id: 'wasitiyyah_tahawiyyah', title: 'العقيدة الواسطية والعقيدة الطحاوية', category: 'العقيدة', enabled: true },
  { id: 'raheeq', title: 'الرحيق المختوم', category: 'السيرة النبوية', enabled: true },
  { id: 'fiqh_sunnah', title: 'فقه السنة للشيخ سيد سابق', category: 'الفقه الميسّر', enabled: false }
];

let customBooks = JSON.parse(localStorage.getItem(STORAGE_CUSTOM_BOOKS) || '[]');
let defaultBooks = JSON.parse(localStorage.getItem(STORAGE_DEFAULT_BOOKS) || 'null') || DEFAULT_REFERENCES_SEED;


const googleLoginBtn = document.getElementById('googleLoginBtn');
const userCard = document.getElementById('userCard');
const userAvatar = document.getElementById('userAvatar');
const userName = document.getElementById('userName');
const logoutBtn = document.getElementById('logoutBtn');

const STORAGE_CHATS = 'noor_chats_v2';
const STORAGE_FAVS = 'noor_saved_verses_v2';

let chats = JSON.parse(localStorage.getItem(STORAGE_CHATS) || '[]');
let savedVerses = JSON.parse(localStorage.getItem(STORAGE_FAVS) || '[]');
let currentChatId = null;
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
      }
      if (Array.isArray(data.savedVerses)) {
        savedVerses = data.savedVerses;
      }
      localStorage.setItem(STORAGE_CHATS, JSON.stringify(chats));
      localStorage.setItem(STORAGE_FAVS, JSON.stringify(savedVerses));
      renderChatList();
      updateFavBadge();
      if (currentChatId) {
        await loadChatMessages(currentChatId);
      }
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
  const q = chatSearchQuery.trim().toLowerCase();
  const filtered = q
    ? chats.filter((c) => (c.title || '').toLowerCase().includes(q))
    : [...chats];

  if (filtered.length === 0) {
    chatListEl.innerHTML = q
      ? '<div class="empty-chats">لا توجد نتائج مطابقة</div>'
      : '<div class="empty-chats">لا توجد محادثات بعد</div>';
    return;
  }

  // Sort pinned chats first, then by updatedAt descending
  filtered.sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });

  chatListEl.innerHTML = filtered
    .map(
      (c) => `
      <div class="chat-item ${c.id === currentChatId ? 'active' : ''} ${c.pinned ? 'pinned' : ''}" data-chat-id="${c.id}">
        <span class="chat-item-title">${escapeHTML(c.title)}</span>
        <div class="chat-item-actions">
          <button class="chat-pin-btn ${c.pinned ? 'is-pinned' : ''}" data-pin-id="${c.id}" title="${c.pinned ? 'إلغاء التثبيت' : 'تثبيت المحادثة'}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="${c.pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 17v5"></path>
              <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path>
            </svg>
          </button>
          <button class="chat-del-btn" data-del-id="${c.id}" title="حذف">✕</button>
        </div>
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


// ── 7b. Books & References Library (Study / RAG-lite) ──────
function saveBooksState() {
  try {
    localStorage.setItem(STORAGE_CUSTOM_BOOKS, JSON.stringify(customBooks));
    localStorage.setItem(STORAGE_DEFAULT_BOOKS, JSON.stringify(defaultBooks));
    return true;
  } catch (e) {
    alert('مساحة التخزين المحلية ممتلئة. يرجى حذف كتاب قديم أو رفع ملف أصغر حجماً.');
    return false;
  }
}

function updateBooksBadge() {
  const activeCustom = customBooks.filter((b) => b.enabled).length;
  const activeDefault = defaultBooks.filter((b) => b.enabled).length;
  const totalActive = activeCustom + activeDefault;

  booksCount.textContent = totalActive;
  booksCount.hidden = totalActive === 0;

  if (activeCustom > 0) {
    activeBooksBar.hidden = false;
    activeBooksText.textContent =
      activeCustom === 1
        ? 'نور يستعين بكتاب واحد مرفق من مكتبتك'
        : `نور يستعين بـ ${activeCustom} كتب مرفقة من مكتبتك`;
  } else {
    activeBooksBar.hidden = true;
  }
}

function renderBooksModal() {
  if (customBooks.length === 0) {
    customBooksList.innerHTML =
      '<div class="empty-books">لم ترفق أي كتب بعد. اضغط على "+ إضافة كتاب جديد" من القائمة الجانبية لرفع كتاب أو لصق نص.</div>';
  } else {
    customBooksList.innerHTML = customBooks
      .map((b) => {
        const words = b.content.trim().split(/\s+/).filter(Boolean).length;
        return `
        <div class="book-card ${b.enabled ? 'active' : ''}">
          <div class="book-info">
            <div class="book-title">${escapeHTML(b.title)}</div>
            <div class="book-meta">${words.toLocaleString('ar-EG')} كلمة · ${b.enabled ? 'مفعّل للدراسة' : 'معطّل'}</div>
          </div>
          <div class="book-actions">
            <label class="switch" title="تفعيل أو تعطيل">
              <input type="checkbox" class="custom-book-toggle" data-book-id="${b.id}" ${b.enabled ? 'checked' : ''}>
              <span class="slider"></span>
            </label>
            <button class="book-del-btn" data-del-book="${b.id}" title="حذف الكتاب">✕</button>
          </div>
        </div>`;
      })
      .join('');
  }

  defaultBooksList.innerHTML = defaultBooks
    .map(
      (b) => `
      <div class="book-card ${b.enabled ? 'active' : ''}">
        <div class="book-info">
          <div class="book-title">${escapeHTML(b.title)}</div>
          <div class="book-meta">${escapeHTML(b.category)}</div>
        </div>
        <div class="book-actions">
          <label class="switch" title="تفعيل أو تعطيل">
            <input type="checkbox" class="default-book-toggle" data-default-id="${b.id}" ${b.enabled ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </div>
      </div>`
    )
    .join('');
}

function normalizeArabic(text) {
  return text
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

function getRelevantBookReferences(query) {
  const activeDefaultTitles = defaultBooks.filter((b) => b.enabled).map((b) => b.title);
  const activeCustom = customBooks.filter((b) => b.enabled && b.content && b.content.trim());

  if (activeCustom.length === 0) {
    return { defaultBooks: activeDefaultTitles, customExcerpts: [] };
  }

  const stopWords = new Set(['من', 'في', 'عن', 'على', 'الى', 'إلى', 'هذا', 'هذه', 'التي', 'الذي', 'ما', 'هل', 'كيف', 'لماذا', 'انا', 'أنت', 'هو', 'هي', 'ان', 'أن', 'لا', 'لم', 'لن', 'و', 'او', 'أو', 'ثم', 'مع', 'بعد', 'قبل', 'لي', 'لك', 'عنك']);
  const queryTerms = normalizeArabic(query)
    .split(/[^a-z0-9\u0621-\u064A]+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));

  const scoredChunks = [];
  const CHUNK_SIZE = 950;
  const OVERLAP = 150;

  for (const book of activeCustom) {
    const cleanContent = book.content.trim();
    if (cleanContent.length <= CHUNK_SIZE) {
      scoredChunks.push({ title: book.title, text: cleanContent, score: 5 });
      continue;
    }

    let start = 0;
    let chunkIdx = 0;
    while (start < cleanContent.length) {
      const slice = cleanContent.slice(start, start + CHUNK_SIZE);
      const normSlice = normalizeArabic(slice);
      let score = chunkIdx === 0 ? 0.5 : 0; // slight preference for intro if general query
      for (const term of queryTerms) {
        if (normSlice.includes(term)) {
          score += 2;
        }
      }
      scoredChunks.push({ title: book.title, text: slice, score });
      start += CHUNK_SIZE - OVERLAP;
      chunkIdx++;
    }
  }

  scoredChunks.sort((a, b) => b.score - a.score);

  const selected = [];
  let totalChars = 0;
  const MAX_TOTAL_CHARS = 4500;
  for (const item of scoredChunks) {
    if (selected.length >= 5 || totalChars + item.text.length > MAX_TOTAL_CHARS) break;
    selected.push({ title: item.title, text: item.text });
    totalChars += item.text.length;
  }

  return {
    defaultBooks: activeDefaultTitles,
    customExcerpts: selected
  };
}

async function extractTextFromPDF(file) {
  if (!window.pdfjsLib) {
    throw new Error('مكتبة قراءة PDF غير متاحة حالياً. جرّب رفع الملف بصيغة TXT أو لصق النص يدوياً.');
  }
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  const maxPages = Math.min(pdf.numPages, 150);

  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageStr = content.items.map((it) => it.str).join(' ');
    fullText += pageStr + '\n\n';
  }
  return fullText.trim();
}

function showUploadStatus(msg, isError = false) {
  uploadStatus.textContent = msg;
  uploadStatus.className = 'upload-status' + (isError ? ' error' : '');
  uploadStatus.hidden = false;
  setTimeout(() => {
    uploadStatus.hidden = true;
  }, 4500);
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
      body: JSON.stringify({ history: chat.messages, references: getRelevantBookReferences(msg) })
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

closeSidebarBtn.addEventListener('click', () => {
  if (window.innerWidth <= 768) {
    closeMobileSidebar();
  } else {
    sidebar.classList.toggle('collapsed');
  }
});

toggleSearchBtn.addEventListener('click', () => {
  sidebarSearchWrap.hidden = !sidebarSearchWrap.hidden;
  if (!sidebarSearchWrap.hidden) {
    chatSearchInput.focus();
  } else {
    chatSearchInput.value = '';
    chatSearchQuery = '';
    renderChatList();
  }
});

chatSearchInput.addEventListener('input', () => {
  chatSearchQuery = chatSearchInput.value;
  renderChatList();
});

addBookQuickBtn.addEventListener('click', () => {
  uploadStatus.hidden = true;
  addBookModal.hidden = false;
  closeMobileSidebar();
});

closeAddBookBtn.addEventListener('click', () => (addBookModal.hidden = true));
addBookModal.addEventListener('click', (e) => {
  if (e.target === addBookModal) addBookModal.hidden = true;
});
sidebarOverlay.addEventListener('click', closeMobileSidebar);

newChatBtn.addEventListener('click', createNewChat);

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

booksBtn.addEventListener('click', () => {
  renderBooksModal();
  booksModal.hidden = false;
  closeMobileSidebar();
});

activeBooksPill.addEventListener('click', () => {
  renderBooksModal();
  booksModal.hidden = false;
});

closeBooksBtn.addEventListener('click', () => (booksModal.hidden = true));
booksModal.addEventListener('click', (e) => {
  if (e.target === booksModal) booksModal.hidden = true;
});

uploadBookBtn.addEventListener('click', () => bookFileInput.click());

bookFileInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;

  uploadBookBtn.disabled = true;
  showUploadStatus('جاري قراءة وتجهيز الكتاب...');

  for (const file of files) {
    try {
      const ext = file.name.split('.').pop().toLowerCase();
      let text = '';
      if (ext === 'pdf') {
        text = await extractTextFromPDF(file);
      } else {
        text = await file.text();
      }

      if (!text || text.trim().length < 20) {
        showUploadStatus(`لم يتم العثور على نص قابل للقراءة داخل "${file.name}".`, true);
        continue;
      }

      const trimmed = text.slice(0, 180000); // cap single book at ~180k chars for localStorage safety
      const title = file.name.replace(/\.(pdf|txt|md)$/i, '');
      customBooks.unshift({
        id: 'book_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        title,
        content: trimmed,
        enabled: true,
        addedAt: Date.now()
      });

      if (saveBooksState()) {
        renderBooksModal();
        updateBooksBadge();
        showUploadStatus(`تمت إضافة "${title}" بنجاح، وسيستعين به نور في إجاباته.`);
      } else {
        customBooks.shift();
      }
    } catch (err) {
      showUploadStatus(err.message || `تعذّر قراءة الملف "${file.name}".`, true);
    }
  }

  bookFileInput.value = '';
  uploadBookBtn.disabled = false;
});

toggleManualBookBtn.addEventListener('click', () => {
  manualBookForm.hidden = !manualBookForm.hidden;
  if (!manualBookForm.hidden) manualBookTitle.focus();
});

cancelManualBtn.addEventListener('click', () => {
  manualBookForm.hidden = true;
  manualBookForm.reset();
});

manualBookForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = manualBookTitle.value.trim();
  const content = manualBookContent.value.trim();
  if (!title || content.length < 15) {
    showUploadStatus('يرجى إدخال عنوان ونص مناسب للكتاب.', true);
    return;
  }

  customBooks.unshift({
    id: 'book_' + Date.now(),
    title,
    content: content.slice(0, 180000),
    enabled: true,
    addedAt: Date.now()
  });

  if (saveBooksState()) {
    manualBookForm.reset();
    manualBookForm.hidden = true;
    renderBooksModal();
    updateBooksBadge();
    showUploadStatus(`تم حفظ "${title}" وتفعيله بنجاح.`);
  } else {
    customBooks.shift();
  }
});

booksModal.addEventListener('change', (e) => {
  const customToggle = e.target.closest('.custom-book-toggle');
  if (customToggle) {
    const book = customBooks.find((b) => b.id === customToggle.dataset.bookId);
    if (book) {
      book.enabled = customToggle.checked;
      saveBooksState();
      renderBooksModal();
      updateBooksBadge();
    }
    return;
  }

  const defaultToggle = e.target.closest('.default-book-toggle');
  if (defaultToggle) {
    const book = defaultBooks.find((b) => b.id === defaultToggle.dataset.defaultId);
    if (book) {
      book.enabled = defaultToggle.checked;
      saveBooksState();
      renderBooksModal();
      updateBooksBadge();
    }
  }
});

booksModal.addEventListener('click', (e) => {
  const delBtn = e.target.closest('.book-del-btn');
  if (delBtn) {
    customBooks = customBooks.filter((b) => b.id !== delBtn.dataset.delBook);
    saveBooksState();
    renderBooksModal();
    updateBooksBadge();
  }
});


document.addEventListener('click', async (e) => {
  const pinBtn = e.target.closest('.chat-pin-btn');
  if (pinBtn) {
    e.stopPropagation();
    const id = pinBtn.dataset.pinId;
    const target = chats.find((c) => c.id === id);
    if (target) {
      target.pinned = !target.pinned;
      renderChatList();
      saveToCloud();
    }
    return;
  }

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
updateBooksBadge();
renderChatList();
