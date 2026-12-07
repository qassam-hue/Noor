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

// ── 2. State & Elements ────────────────────────────────────
const chatWrap = document.getElementById('chatWrap');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const newChatBtn = document.getElementById('newChatBtn');
const favoritesBtn = document.getElementById('favoritesBtn');
const favCount = document.getElementById('favCount');
const favModal = document.getElementById('favModal');
const closeFavBtn = document.getElementById('closeFavBtn');
const favList = document.getElementById('favList');

const STORAGE_CHAT = 'noor_chat_history_v1';
const STORAGE_FAVS = 'noor_saved_verses_v1';

let conversationHistory = JSON.parse(localStorage.getItem(STORAGE_CHAT) || '[]');
let savedVerses = JSON.parse(localStorage.getItem(STORAGE_FAVS) || '[]');
let isLoading = false;
let currentAudio = null;
let currentPlayBtn = null;

// ── 3. Audio Player ────────────────────────────────────────
function toggleAudio(url, btn) {
  if (!url) return;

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

// ── 4. Verified Quran Fetcher (AlQuran.cloud) ──────────────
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

  return safe
    .split(/

+/)
    .map((block) => (block.trim().startsWith('<div class="verse-block"') ? block : `<p>${block.replace(/
/g, '<br>')}</p>`))
    .join('');
}

// ── 5. Chat UI Helpers ─────────────────────────────────────
function hideWelcome() {
  const w = document.getElementById('welcome');
  if (w) w.style.display = 'none';
}

function appendMessage(role, content, isHTML = false) {
  const wrap = document.createElement('div');
  wrap.className = `msg ${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = role === 'user' ? '🙂' : '🌙';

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
  wrap.innerHTML = `<div class="avatar">🌙</div><div class="bubble typing"><span></span><span></span><span></span></div>`;
  chatWrap.appendChild(wrap);
  chatWrap.scrollTop = chatWrap.scrollHeight;
}

function removeTyping() {
  const t = document.getElementById('typing-indicator');
  if (t) t.remove();
}

// ── 6. Favorites Management ────────────────────────────────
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
  localStorage.setItem(STORAGE_FAVS, JSON.stringify(savedVerses));
  updateFavBadge();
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

document.addEventListener('click', (e) => {
  const playBtn = e.target.closest('.play-btn');
  if (playBtn) {
    toggleAudio(playBtn.dataset.audio, playBtn);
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
    localStorage.setItem(STORAGE_FAVS, JSON.stringify(savedVerses));
    updateFavBadge();
    renderFavoritesModal();
  }
});

// ── 7. Send Message ────────────────────────────────────────
async function sendMessage(text) {
  const msg = text || userInput.value.trim();
  if (!msg || isLoading) return;

  hideWelcome();
  appendMessage('user', msg);

  if (!text) {
    userInput.value = '';
    userInput.style.height = 'auto';
  }

  sendBtn.disabled = true;
  isLoading = true;

  conversationHistory.push({ role: 'user', content: msg });
  localStorage.setItem(STORAGE_CHAT, JSON.stringify(conversationHistory));
  showTyping();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ history: conversationHistory })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Connection error');

    conversationHistory.push({ role: 'assistant', content: data.reply });
    localStorage.setItem(STORAGE_CHAT, JSON.stringify(conversationHistory));

    const html = await renderAIContent(data.reply);
    removeTyping();
    appendMessage('ai', html, true);
  } catch (err) {
    removeTyping();
    appendMessage('ai', 'عذراً، حدث خطأ مؤقت في الاتصال. تأكد من الإنترنت وحاول مرة أخرى 🌙');
  } finally {
    isLoading = false;
    sendBtn.disabled = !userInput.value.trim();
  }
}

function sendSuggestion(btn) {
  sendMessage(btn.textContent.trim());
}

// ── 8. Init & Listeners ────────────────────────────────────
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

newChatBtn.addEventListener('click', () => {
  if (currentAudio) currentAudio.pause();
  conversationHistory = [];
  localStorage.removeItem(STORAGE_CHAT);
  location.reload();
});

favoritesBtn.addEventListener('click', () => {
  renderFavoritesModal();
  favModal.hidden = false;
});

closeFavBtn.addEventListener('click', () => (favModal.hidden = true));
favModal.addEventListener('click', (e) => {
  if (e.target === favModal) favModal.hidden = true;
});

(async function restoreChat() {
  updateFavBadge();
  if (conversationHistory.length === 0) return;
  hideWelcome();
  for (const m of conversationHistory) {
    if (m.role === 'user') {
      appendMessage('user', m.content);
    } else {
      const html = await renderAIContent(m.content);
      appendMessage('ai', html, true);
    }
  }
})();
