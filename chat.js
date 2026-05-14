// ============================================================
// CHAT.JS — Firestore messaging (Firebase Compat SDK, no ES modules)
// Globals: db, currentUser (auth.js), all UI functions (ui.js),
//          handleFileInput (storage.js), getCurrentPosition (location.js)
// ============================================================

let activePeer        = null;
let activeChatId      = null;
let msgsUnsubscribe   = null;
let typingUnsubscribe = null;
let usersUnsubscribe  = null;
let typingTimeout     = null;
let allUsers          = [];
let pendingReply      = null; // { msgId, text, senderName }

function getChatId(uid1, uid2) {
  return [uid1, uid2].sort().join('_');
}

function initChat(user) {
  listenUsers(user);
  listenOwnProfile(user);
  showEmptyState();
  initInputBar(user);
  initMobileSidebar();
  initSearchFilter();
}

// ── Live listener for own Firestore profile (photo + bio updates) ─
function listenOwnProfile(user) {
  db.collection('users').doc(user.uid).onSnapshot(function(doc) {
    if (!doc.exists) return;
    const data = doc.data();
    // Explicitly carry uid — Auth user properties aren't own-enumerable
    renderCurrentUser({
      uid:         user.uid,
      displayName: data.name || user.displayName || 'You',
      email:       data.email || user.email || '',
      photoURL:    data.photoURL || user.photoURL || '',
      bio:         data.bio || ''
    });
  });
}

// ── Listen to all users ───────────────────────────────────────
function listenUsers(currentUserObj) {
  if (usersUnsubscribe) usersUnsubscribe();

  usersUnsubscribe = db.collection('users').onSnapshot(snapshot => {
    allUsers = snapshot.docs
      .map(d => ({ uid: d.id, ...d.data() }))
      .filter(u => u.uid !== currentUserObj.uid);

    enrichUsersWithLastMessage(currentUserObj.uid, allUsers).then(enriched => {
      renderUsersList(enriched, currentUserObj.uid, activePeer?.uid, peer => {
        selectChat(peer, currentUserObj);
      });
    });
  }, err => {
    console.error('Users listener error:', err);
    showToast('Could not load users list.', 'error');
  });
}

// ── Enrich sidebar users with last message + unread count ─────
async function enrichUsersWithLastMessage(myUid, users) {
  const enriched = await Promise.all(users.map(async u => {
    try {
      const chatId  = getChatId(myUid, u.uid);
      const chatDoc = await db.collection('chats').doc(chatId).get();

      if (chatDoc.exists) {
        const data = chatDoc.data();
        const lm   = data.lastMessage || {};
        return {
          ...u,
          lastMessagePreview: formatPreview(lm),
          lastMessageTime:    formatRelativeTime(lm.timestamp),
          updatedAt:          data.updatedAt,
          unreadCount:        (data.unreadCounts && data.unreadCounts[myUid]) || 0
        };
      }
    } catch (_) {}
    return u;
  }));

  return enriched.sort((a, b) => {
    const ta = a.updatedAt?.seconds || 0;
    const tb = b.updatedAt?.seconds || 0;
    return tb - ta;
  });
}

function formatPreview(lm = {}) {
  if (!lm.type) return '';
  const icons = { image: '📷 Photo', audio: '🎵 Audio', video: '🎥 Video', file: '📎 File', location: '📍 Location' };
  return lm.type === 'text' ? (lm.text || '').slice(0, 40) : (icons[lm.type] || '');
}

// ── Select / open a chat ──────────────────────────────────────
async function selectChat(peer, currentUserObj) {
  document.querySelectorAll('.user-row').forEach(r => {
    r.classList.toggle('active', r.dataset.uid === peer.uid);
  });

  activePeer   = peer;
  activeChatId = getChatId(currentUserObj.uid, peer.uid);

  if (window.innerWidth <= 768) {
    document.getElementById('sidebar')?.classList.remove('open');
  }

  // Ensure chat doc exists
  await db.collection('chats').doc(activeChatId).set({
    participants: [currentUserObj.uid, peer.uid],
    updatedAt:    firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  // Reset unread count for me
  db.collection('chats').doc(activeChatId).set(
    { unreadCounts: { [currentUserObj.uid]: 0 } },
    { merge: true }
  ).catch(function(){});

  renderChatHeader(peer);
  showChatView();
  initScrollToBottom();

  document.getElementById('chatInputArea').style.display = 'block';
  document.getElementById('chatHeader').style.display   = 'flex';

  cancelReply();

  if (msgsUnsubscribe)   msgsUnsubscribe();
  if (typingUnsubscribe) typingUnsubscribe();

  listenMessages(currentUserObj, peer);
  listenTyping(currentUserObj.uid, peer.uid, peer.name);
  markMessagesSeen(currentUserObj.uid, peer.uid);
}

// ── Listen to messages ────────────────────────────────────────
function listenMessages(currentUserObj, peer) {
  const q = db.collection('messages').doc(activeChatId).collection('msgs')
              .orderBy('timestamp', 'asc');

  let lastDateLabel = null;
  let isInitialLoad = true;

  msgsUnsubscribe = q.onSnapshot(snapshot => {
    const msgsArea = document.getElementById('messagesArea');
    if (!msgsArea) return;
    msgsArea.innerHTML = '';
    lastDateLabel = null;

    snapshot.docs.forEach(d => {
      const msg = { id: d.id, ...d.data() };

      const dateLabel = getDateLabel(msg.timestamp);
      if (dateLabel && dateLabel !== lastDateLabel) {
        msgsArea.appendChild(renderDateSeparator(dateLabel));
        lastDateLabel = dateLabel;
      }

      const bubble = buildMessageBubble(msg, currentUserObj.uid, peer.name, peer.uid);
      msgsArea.appendChild(bubble);
    });

    scrollToBottom(false);

    // Detect new incoming messages for notifications (skip history)
    snapshot.docChanges().forEach(change => {
      if (change.type !== 'added') return;
      if (isInitialLoad) return;
      const msg = { id: change.doc.id, ...change.doc.data() };
      if (msg.senderId !== currentUserObj.uid && document.hidden) {
        playBeep();
        const preview = msg.type === 'text' ? msg.content.slice(0, 60) : '[' + msg.type + ']';
        showBrowserNotification(peer.name, preview);
      }
    });

    setTimeout(function() { isInitialLoad = false; }, 0);

  }, err => {
    console.error('Messages listener error:', err);
    showToast('Could not load messages.', 'error');
  });
}

// ── Typing indicator ──────────────────────────────────────────
function listenTyping(myUid, peerUid, peerName) {
  if (typingUnsubscribe) typingUnsubscribe();

  typingUnsubscribe = db.collection('typing').doc(activeChatId).onSnapshot(snap => {
    if (!snap.exists) { hideTypingIndicator(); return; }
    const data = snap.data();
    if (data[peerUid] === true) showTypingIndicator(peerName);
    else                        hideTypingIndicator();
  });
}

// ── Send a message ────────────────────────────────────────────
async function sendMessage({ type, content, fileName = null }) {
  if (!activeChatId || !activePeer || !currentUser) return;

  const ts = firebase.firestore.FieldValue.serverTimestamp();

  const msgData = {
    senderId:  currentUser.uid,
    type,
    content,
    timestamp: ts,
    seen:      false
  };
  if (fileName)    msgData.fileName = fileName;
  if (pendingReply) msgData.replyTo = pendingReply;

  cancelReply();

  try {
    await db.collection('messages').doc(activeChatId).collection('msgs').add(msgData);

    await db.collection('chats').doc(activeChatId).update({
      lastMessage: {
        text:      type === 'text' ? content : '',
        type,
        timestamp: ts
      },
      updatedAt: ts,
      ['unreadCounts.' + activePeer.uid]: firebase.firestore.FieldValue.increment(1)
    });

    clearTypingStatus();
  } catch (err) {
    console.error('Send error:', err);
    showToast('Failed to send message. Please try again.', 'error');
  }
}

// ── Delete a message ──────────────────────────────────────────
async function deleteMessage(msgId) {
  closeMsgContextMenu();
  if (!activeChatId || !msgId) return;
  try {
    await db.collection('messages').doc(activeChatId).collection('msgs').doc(msgId).delete();
  } catch (err) {
    showToast('Could not delete message.', 'error');
  }
}

// ── Reply state ───────────────────────────────────────────────
function setReply(replyData) {
  pendingReply = replyData;
  const preview  = document.getElementById('replyPreview');
  const nameEl   = document.getElementById('replyPreviewName');
  const textEl   = document.getElementById('replyPreviewText');
  if (!preview) return;
  if (nameEl) nameEl.textContent = replyData.senderName;
  if (textEl) textEl.textContent = replyData.text.slice(0, 80);
  preview.style.display = 'flex';
  document.getElementById('msgInput')?.focus();
}

function cancelReply() {
  pendingReply = null;
  const preview = document.getElementById('replyPreview');
  if (preview) preview.style.display = 'none';
}

// ── Mark received messages as seen ───────────────────────────
async function markMessagesSeen(myUid, peerUid) {
  try {
    const snap = await db.collection('messages').doc(activeChatId).collection('msgs')
      .where('senderId', '==', peerUid)
      .where('seen', '==', false)
      .get();
    snap.forEach(d => d.ref.update({ seen: true }));
  } catch (_) {}
}

// ── Typing status ─────────────────────────────────────────────
async function setTypingStatus(isTyping) {
  if (!activeChatId || !currentUser) return;
  try {
    await db.collection('typing').doc(activeChatId).set(
      { [currentUser.uid]: isTyping },
      { merge: true }
    );
  } catch (_) {}
}

function clearTypingStatus() {
  setTypingStatus(false);
  clearTimeout(typingTimeout);
}

// ── Input bar ────────────────────────────────────────────────
function initInputBar(user) {
  const inputEl     = document.getElementById('msgInput');
  const sendBtn     = document.getElementById('sendBtn');
  const attachBtn   = document.getElementById('attachBtn');
  const fileInput   = document.getElementById('fileInput');
  const locationBtn = document.getElementById('locationBtn');

  document.getElementById('chatInputArea').style.display = 'none';
  document.getElementById('chatHeader').style.display   = 'none';

  if (!inputEl) return;

  initEmojiPanel(inputEl);

  inputEl.addEventListener('input', () => {
    autoResize(inputEl);
    updateSendBtn(inputEl);
    if (activeChatId) {
      setTypingStatus(true);
      clearTimeout(typingTimeout);
      typingTimeout = setTimeout(() => setTypingStatus(false), 2500);
    }
  });

  inputEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText(inputEl);
    }
  });

  // Paste image from clipboard
  inputEl.addEventListener('paste', function(e) {
    const items = (e.clipboardData || window.clipboardData).items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        e.preventDefault();
        const file = items[i].getAsFile();
        if (!file || !activeChatId) return;
        handleFileInput(file, activeChatId, user.uid, function(result) {
          sendMessage({ type: result.type, content: result.url, fileName: result.fileName });
        });
        return;
      }
    }
  });

  sendBtn?.addEventListener('click', () => handleSendText(inputEl));
  attachBtn?.addEventListener('click', () => fileInput?.click());

  fileInput?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file || !activeChatId) return;
    await handleFileInput(file, activeChatId, user.uid, ({ url, type, fileName }) => {
      sendMessage({ type, content: url, fileName });
    });
    fileInput.value = '';
  });

  locationBtn?.addEventListener('click', async () => {
    if (!activeChatId) { showToast('Select a conversation first.', 'warning'); return; }
    try {
      const coords = await getCurrentPosition();
      await sendMessage({ type: 'location', content: coords });
      showToast('Location shared!', 'success');
    } catch (_) {}
  });
}

function handleSendText(inputEl) {
  const text = inputEl.value.trim();
  if (!text || !activeChatId) return;
  sendMessage({ type: 'text', content: text });
  inputEl.value = '';
  autoResize(inputEl);
  updateSendBtn(inputEl);
}
