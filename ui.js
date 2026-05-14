// ============================================================
// UI.JS — All DOM rendering (no ES modules)
// Depends on: getInitials, getAvatarClass (from auth.js)
// ============================================================

// ── Toast ─────────────────────────────────────────────────────
function showToast(msg, type) {
  type = type || 'info';
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const icons = {
    error:   '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>',
    success: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>',
    warning: '<path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/>',
    info:    '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>'
  };
  const toast = document.createElement('div');
  toast.className = 'toast ' + type;
  toast.innerHTML =
    '<svg class="toast-icon" viewBox="0 0 24 24">' + (icons[type] || icons.info) + '</svg>' +
    '<span class="toast-msg">' + msg + '</span>';
  toast.onclick = () => toast.remove();
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s forwards';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ── Avatar helper — shows photo if available, else initials ──
function renderAvatarHTML(uid, name, photoURL, inlineStyle) {
  inlineStyle = inlineStyle || 'width:42px;height:42px;font-size:.85rem';
  if (photoURL) {
    return '<img class="avatar avatar-photo ' + getAvatarClass(uid) + '" src="' + esc(photoURL) +
           '" alt="' + esc(getInitials(name)) + '" style="' + inlineStyle + '">';
  }
  return '<div class="avatar ' + getAvatarClass(uid) + '" style="' + inlineStyle + '">' + getInitials(name) + '</div>';
}

// ── Render current user in sidebar ───────────────────────────
function renderCurrentUser(user) {
  const avatarEl = document.getElementById('currentUserAvatar');
  const nameEl   = document.getElementById('currentUserName');
  if (!avatarEl || !nameEl) return;
  const name     = user.displayName || user.name || 'You';
  const photoURL = user.photoURL || '';

  avatarEl.innerHTML =
    '<div class="my-avatar-wrap" title="Edit profile">' +
      renderAvatarHTML(user.uid, name, photoURL, 'width:42px;height:42px;font-size:.85rem') +
      '<div class="avatar-cam-badge">📷</div>' +
    '</div>';
  nameEl.textContent = name;

  avatarEl.style.cursor = 'pointer';
  avatarEl.onclick = function() { openMyProfile(user); };
}

// ── Render users list ─────────────────────────────────────────
function renderUsersList(users, currentUid, activeChatUid, onSelect) {
  const list = document.getElementById('usersList');
  if (!list) return;
  list.innerHTML = '';

  const others = users.filter(u => u.uid !== currentUid);
  if (!others.length) {
    list.innerHTML = '<div class="sidebar-empty">No other users yet.<br>Ask a friend to sign up!</div>';
    return;
  }

  others.forEach(u => {
    const row = document.createElement('div');
    row.className = 'user-row' + (u.uid === activeChatUid ? ' active' : '');
    row.dataset.uid = u.uid;
    const isOnline = u.status === 'online';
    const preview  = u.lastMessagePreview || (u.status === 'offline' && u.lastSeen ? 'Last seen ' + formatRelativeTime(u.lastSeen) : '');
    const time     = u.lastMessageTime    || '';
    const unread   = u.unreadCount        || 0;

    row.innerHTML =
      '<div class="user-row-avatar">' +
        renderAvatarHTML(u.uid, u.name, u.photoURL || '', 'width:42px;height:42px;font-size:.85rem') +
        '<div class="user-status-dot ' + (isOnline ? 'online' : 'offline') + '"></div>' +
      '</div>' +
      '<div class="user-row-info">' +
        '<div class="user-row-top">' +
          '<span class="user-row-name">' + esc(u.name) + '</span>' +
          '<span class="user-row-time">' + time + '</span>' +
        '</div>' +
        '<div class="user-row-bottom">' +
          '<span class="user-row-preview">' + esc(preview) + '</span>' +
          (unread > 0 ? '<span class="unread-badge">' + unread + '</span>' : '') +
        '</div>' +
      '</div>';

    row.addEventListener('click', () => onSelect(u));
    list.appendChild(row);
  });
}

// ── Chat header ───────────────────────────────────────────────
function renderChatHeader(user) {
  const content = document.getElementById('chatHeaderContent');
  if (!content) return;
  const isOnline   = user.status === 'online';
  const statusText = isOnline ? 'Active now' : ('Last seen ' + formatRelativeTime(user.lastSeen));

  content.innerHTML =
    '<div class="chat-header-avatar">' +
      renderAvatarHTML(user.uid, user.name, user.photoURL || '', 'width:42px;height:42px;font-size:.9rem') +
      (isOnline ? '<div class="online-dot"></div>' : '') +
    '</div>' +
    '<div class="chat-header-info">' +
      '<div class="chat-header-name">' + esc(user.name) + '</div>' +
      '<div class="chat-header-status ' + (isOnline ? 'online' : '') + '">' + statusText + '</div>' +
    '</div>' +
    '<div class="chat-header-actions">' +
      '<button class="chat-action-btn" id="chatInfoBtn" title="Info">' +
        '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>' +
      '</button>' +
    '</div>';

  // Fix: attach event listener to info button
  const infoBtn = content.querySelector('#chatInfoBtn');
  if (infoBtn) {
    infoBtn.addEventListener('click', function() { openProfilePanel(user); });
  }
}

// ── Empty / chat states ───────────────────────────────────────
function showEmptyState() {
  const area = document.getElementById('chatArea');
  if (!area) return;
  area.innerHTML =
    '<div class="empty-state">' +
      '<div class="empty-icon"><svg viewBox="0 0 24 24"><path d="M20 2H4C2.9 2 2 2.9 2 4v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/></svg></div>' +
      '<div class="empty-title">Select a conversation</div>' +
      '<div class="empty-sub">Choose someone from the sidebar to start chatting</div>' +
    '</div>';
}

function showChatView() {
  const area = document.getElementById('chatArea');
  if (!area) return;
  area.innerHTML = '<div id="messagesArea" class="messages-area"></div>';
}

// ── Date separator ────────────────────────────────────────────
function renderDateSeparator(label) {
  const sep = document.createElement('div');
  sep.className = 'date-separator';
  sep.innerHTML = '<div class="date-sep-line"></div><span class="date-sep-label">' + label + '</span><div class="date-sep-line"></div>';
  return sep;
}

// ── Message bubble ────────────────────────────────────────────
function buildMessageBubble(msg, currentUid, peerName, peerUid) {
  const isSent = msg.senderId === currentUid;
  const row = document.createElement('div');
  row.className = 'msg-row ' + (isSent ? 'sent' : 'received');
  row.dataset.msgId = msg.id;

  if (!isSent) {
    const av = document.createElement('div');
    av.className = 'msg-avatar-wrap';
    const peerPhoto = (typeof activePeer !== 'undefined' && activePeer && activePeer.photoURL) ? activePeer.photoURL : '';
    av.innerHTML = renderAvatarHTML(peerUid, peerName, peerPhoto, 'width:32px;height:32px;font-size:.7rem');
    row.appendChild(av);
  }

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';

  // Reply-to block
  if (msg.replyTo && msg.replyTo.text) {
    const replyBlock = document.createElement('div');
    replyBlock.className = 'msg-reply-block';
    replyBlock.innerHTML =
      '<div class="msg-reply-name">' + esc(msg.replyTo.senderName) + '</div>' +
      '<div class="msg-reply-text">' + esc(msg.replyTo.text.slice(0, 80)) + '</div>';
    bubble.appendChild(replyBlock);
  }

  // Message content
  switch (msg.type) {
    case 'image':
      var img = document.createElement('img');
      img.className = 'msg-image'; img.src = msg.content; img.alt = 'Image'; img.loading = 'lazy';
      img.onclick = function() { openLightbox(msg.content); };
      bubble.appendChild(img);
      break;
    case 'audio':
      var aw = document.createElement('div'); aw.className = 'msg-audio';
      var au = document.createElement('audio'); au.controls = true; au.preload = 'metadata';
      au.innerHTML = '<source src="' + msg.content + '">';
      aw.appendChild(au); bubble.appendChild(aw);
      break;
    case 'video':
      var vid = document.createElement('video'); vid.className = 'msg-video';
      vid.controls = true; vid.preload = 'metadata';
      vid.innerHTML = '<source src="' + msg.content + '">';
      bubble.appendChild(vid);
      break;
    case 'file':
      var fw = document.createElement('div'); fw.className = 'msg-file';
      fw.innerHTML =
        '<div class="file-icon-wrap"><svg viewBox="0 0 24 24"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg></div>' +
        '<div class="file-info"><div class="file-name">' + esc(msg.fileName || 'Document') + '</div></div>' +
        '<a class="file-download" href="' + msg.content + '" download="' + esc(msg.fileName || 'file') + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg></a>';
      bubble.appendChild(fw);
      break;
    case 'location':
      var lw = document.createElement('div'); lw.className = 'msg-location';
      var mapId = 'map-' + msg.id;
      lw.innerHTML =
        '<div class="location-map" id="' + mapId + '"></div>' +
        '<div class="location-label"><svg viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg> Live Location</div>';
      bubble.appendChild(lw);
      requestAnimationFrame(function() { initLocationMap(msg.id, msg.content.lat, msg.content.lng); });
      break;
    default:
      var sp = document.createElement('span'); sp.className = 'msg-text'; sp.textContent = msg.content;
      bubble.appendChild(sp);
  }

  // Meta: time + ticks
  var meta = document.createElement('div'); meta.className = 'msg-meta';
  var timeEl = document.createElement('span'); timeEl.className = 'msg-time';
  timeEl.textContent = formatMsgTime(msg.timestamp);
  meta.appendChild(timeEl);

  if (isSent) {
    var ticks = document.createElement('span');
    ticks.className = 'msg-ticks' + (msg.seen ? ' seen' : '');
    ticks.innerHTML = msg.seen
      ? '<svg viewBox="0 0 24 24"><path d="M18 7l-1.41-1.41-6.34 6.34 1.41 1.41L18 7zm4.24-1.41L11.66 16.17 7.48 12l-1.41 1.41L11.66 19l12-12-1.42-1.41zM.41 13.41L6 19l1.41-1.41L1.83 12 .41 13.41z"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>';
    meta.appendChild(ticks);
  }
  bubble.appendChild(meta);
  row.appendChild(bubble);

  // Click bubble → set reply
  bubble.addEventListener('click', function() {
    if (!activeChatId) return;
    const text = msg.type === 'text' ? msg.content : '[' + msg.type + ']';
    const name = isSent ? 'You' : peerName;
    setReply({ msgId: msg.id, text: text, senderName: name });
  });

  // Right-click / long-press on own messages → delete context menu
  if (isSent) {
    const _msgId = msg.id;
    var _pressTimer;

    row.addEventListener('contextmenu', function(e) {
      e.preventDefault();
      showMsgContextMenu(e.clientX, e.clientY, _msgId);
    });
    row.addEventListener('touchstart', function(e) {
      _pressTimer = setTimeout(function() {
        const touch = e.touches[0];
        showMsgContextMenu(touch.clientX, touch.clientY, _msgId);
      }, 500);
    }, { passive: true });
    row.addEventListener('touchend',  function() { clearTimeout(_pressTimer); });
    row.addEventListener('touchmove', function() { clearTimeout(_pressTimer); });
  }

  return row;
}

// ── Message context menu (delete) ─────────────────────────────
function showMsgContextMenu(x, y, msgId) {
  closeMsgContextMenu();
  const menu = document.createElement('div');
  menu.className = 'msg-context-menu';
  menu.id = 'msgContextMenu';
  // Keep menu within viewport
  menu.style.left = Math.min(x, window.innerWidth - 160) + 'px';
  menu.style.top  = Math.min(y, window.innerHeight - 60) + 'px';
  menu.innerHTML =
    '<button onclick="deleteMessage(\'' + msgId + '\')">' +
      '<svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>' +
      'Delete' +
    '</button>';
  document.body.appendChild(menu);
  setTimeout(function() {
    document.addEventListener('click', closeMsgContextMenu, { once: true });
  }, 0);
}

function closeMsgContextMenu() {
  const m = document.getElementById('msgContextMenu');
  if (m) m.remove();
}

// ── Profile panel ─────────────────────────────────────────────
function openProfilePanel(user) {
  const panel   = document.getElementById('profilePanel');
  const content = document.getElementById('profilePanelContent');
  const overlay = document.getElementById('profilePanelOverlay');
  if (!panel || !content) return;

  const isOnline   = user.status === 'online';
  const statusText = isOnline ? 'Active now' : ('Last seen ' + formatRelativeTime(user.lastSeen));

  content.innerHTML =
    '<div class="pp-avatar-wrap">' +
      renderAvatarHTML(user.uid, user.name, user.photoURL || '', 'width:90px;height:90px;font-size:1.8rem;border-radius:50%') +
      (isOnline ? '<div class="online-dot" style="width:14px;height:14px;border-width:3px;bottom:4px;right:4px"></div>' : '') +
    '</div>' +
    '<div class="pp-name">' + esc(user.name) + '</div>' +
    (user.email ? '<div class="pp-email">' + esc(user.email) + '</div>' : '') +
    (user.bio ? '<div class="pp-bio">' + esc(user.bio) + '</div>' : '') +
    '<div class="pp-status ' + (isOnline ? 'online' : '') + '">' + statusText + '</div>' +
    '<div class="pp-divider"></div>' +
    '<button class="pp-clear-btn" onclick="clearChatDOM()">🗑 Delete All Messages</button>';

  panel.classList.add('open');
  if (overlay) overlay.classList.add('open');

  const closeBtn = document.getElementById('profilePanelClose');
  if (closeBtn) closeBtn.onclick = closeProfilePanel;
  if (overlay)  overlay.onclick  = closeProfilePanel;
}

function closeProfilePanel() {
  const panel   = document.getElementById('profilePanel');
  const overlay = document.getElementById('profilePanelOverlay');
  if (panel)   panel.classList.remove('open');
  if (overlay) overlay.classList.remove('open');
}

async function clearChatDOM() {
  if (!activeChatId) return;

  if (!confirm('Delete all messages permanently? This cannot be undone.')) return;

  closeProfilePanel();
  showToast('Deleting messages...', 'info');

  try {
    // Fetch all messages and batch-delete them
    const snap = await db.collection('messages').doc(activeChatId).collection('msgs').get();

    if (!snap.empty) {
      // Firestore batch supports up to 500 ops
      const batches = [];
      let batch = db.batch();
      let count = 0;

      snap.forEach(function(doc) {
        batch.delete(doc.ref);
        count++;
        if (count % 499 === 0) {
          batches.push(batch.commit());
          batch = db.batch();
        }
      });
      batches.push(batch.commit());
      await Promise.all(batches);
    }

    // Clear lastMessage on the chat document
    await db.collection('chats').doc(activeChatId).update({
      lastMessage: {},
      updatedAt:   firebase.firestore.FieldValue.serverTimestamp()
    });

    const area = document.getElementById('messagesArea');
    if (area) area.innerHTML = '';
    showToast('All messages deleted permanently.', 'success');

  } catch (err) {
    console.error('Clear chat error:', err);
    showToast('Could not delete messages: ' + err.message, 'error');
  }
}

// ── My Profile Panel (edit own photo + bio) ───────────────────
function openMyProfile(user) {
  const panel   = document.getElementById('myProfilePanel');
  const overlay = document.getElementById('myProfileOverlay');
  const content = document.getElementById('myProfileContent');
  if (!panel || !content) return;

  const name     = user.displayName || user.name || 'You';
  const photoURL = user.photoURL || '';
  const bio      = user.bio || 'Hey there! I am using ChatFlow';

  content.innerHTML =
    '<div class="pp-avatar-wrap" style="cursor:pointer" onclick="document.getElementById(\'myPhotoInput\').click()" title="Change photo">' +
      renderAvatarHTML(user.uid, name, photoURL, 'width:90px;height:90px;font-size:1.8rem;border-radius:50%') +
      '<div class="avatar-cam-overlay">📷</div>' +
    '</div>' +
    '<input type="file" id="myPhotoInput" accept="image/*" style="display:none">' +
    '<div class="pp-name">' + esc(name) + '</div>' +
    (user.email ? '<div class="pp-email">' + esc(user.email) + '</div>' : '') +
    '<div class="pp-divider"></div>' +
    '<label class="pp-bio-label">Status / Bio</label>' +
    '<input class="pp-bio-input" id="myBioInput" type="text" maxlength="80" value="' + esc(bio) + '" placeholder="What\'s on your mind?" />' +
    '<button class="pp-save-btn" onclick="saveMyProfile()">Save Changes</button>';

  panel.classList.add('open');
  if (overlay) overlay.classList.add('open');

  // Photo upload handler
  const photoInput = document.getElementById('myPhotoInput');
  if (photoInput) {
    photoInput.onchange = async function(e) {
      const file = e.target.files[0];
      if (!file) return;
      showToast('Uploading photo...', 'info');
      try {
        const result = await uploadFile(file);
        // Save to Firestore (use global currentUser.uid — always valid)
        await db.collection('users').doc(currentUser.uid).set({ photoURL: result.url }, { merge: true });
        // Sync to Firebase Auth profile
        if (auth.currentUser) await auth.currentUser.updateProfile({ photoURL: result.url });
        showToast('Profile photo updated!', 'success');
        closeMyProfile();
      } catch (err) {
        showToast('Photo upload failed: ' + err.message, 'error');
      }
    };
  }

  const overlay2 = document.getElementById('myProfileOverlay');
  if (overlay2) overlay2.onclick = closeMyProfile;
  const closeBtn = document.getElementById('myProfileClose');
  if (closeBtn) closeBtn.onclick = closeMyProfile;
}

function closeMyProfile() {
  const panel   = document.getElementById('myProfilePanel');
  const overlay = document.getElementById('myProfileOverlay');
  if (panel)   panel.classList.remove('open');
  if (overlay) overlay.classList.remove('open');
}

async function saveMyProfile() {
  if (!currentUser) return;
  const bioInput = document.getElementById('myBioInput');
  const bio = bioInput ? bioInput.value.trim() : '';

  try {
    await db.collection('users').doc(currentUser.uid).set({ bio: bio }, { merge: true });
    showToast('Profile saved!', 'success');
    closeMyProfile();
  } catch (err) {
    showToast('Could not save profile: ' + err.message, 'error');
  }
}

// ── Scroll-to-bottom button ───────────────────────────────────
function initScrollToBottom() {
  setTimeout(function() {
    const area = document.getElementById('messagesArea');
    const btn  = document.getElementById('scrollBottomBtn');
    if (!area || !btn) return;

    area.addEventListener('scroll', function() {
      const distFromBottom = area.scrollHeight - area.scrollTop - area.clientHeight;
      btn.classList.toggle('visible', distFromBottom > 150);
    });

    btn.onclick = function() { scrollToBottom(true); };
  }, 100);
}

// ── Browser notifications + beep ──────────────────────────────
function playBeep() {
  try {
    const ctx  = new (window.AudioContext || window.webkitAudioContext)();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  } catch (_) {}
}

function showBrowserNotification(title, body) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body: body });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(function(perm) {
      if (perm === 'granted') new Notification(title, { body: body });
    });
  }
}

// ── Leaflet map in location bubble ────────────────────────────
function initLocationMap(msgId, lat, lng) {
  var mapEl = document.getElementById('map-' + msgId);
  if (!mapEl || mapEl._lf) return;
  if (typeof L === 'undefined') return;
  var map = L.map(mapEl, { center:[lat,lng], zoom:14, zoomControl:false,
    attributionControl:false, dragging:false, scrollWheelZoom:false });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
  var icon = L.divIcon({ className:'',
    html:'<div style="width:20px;height:20px;background:linear-gradient(135deg,#7c3aed,#ec4899);border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>',
    iconSize:[20,20], iconAnchor:[10,20] });
  L.marker([lat,lng],{icon}).addTo(map);
  mapEl._lf = true;
  mapEl.style.cursor = 'pointer';
  mapEl.onclick = function() { window.open('https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lng+'&zoom=15','_blank'); };
}

// ── Lightbox ──────────────────────────────────────────────────
function openLightbox(url) {
  var lb = document.getElementById('lightbox');
  var img = document.getElementById('lightboxImg');
  if (!lb || !img) return;
  img.src = url; lb.classList.add('open');
}
function closeLightbox() {
  var lb = document.getElementById('lightbox');
  if (lb) lb.classList.remove('open');
}

// ── Typing indicator ──────────────────────────────────────────
function showTypingIndicator(name) {
  var area = document.getElementById('typingArea');
  if (!area) return;
  area.innerHTML =
    '<div class="typing-indicator">' +
      '<div class="typing-dots"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>' +
      '<span class="typing-text">' + esc(name) + ' is typing...</span>' +
    '</div>';
}
function hideTypingIndicator() {
  var area = document.getElementById('typingArea');
  if (area) area.innerHTML = '';
}

// ── Upload progress ───────────────────────────────────────────
function showUploadProgress(percent, label) {
  var bar  = document.getElementById('uploadProgress');
  var fill = document.getElementById('progressFill');
  var lbl  = document.getElementById('progressLabel');
  var pct  = document.getElementById('progressPercent');
  if (!bar) return;
  bar.style.display = 'block';
  if (fill) fill.style.width = percent + '%';
  if (lbl)  lbl.textContent  = label || 'Uploading...';
  if (pct)  pct.textContent  = Math.round(percent) + '%';
}
function hideUploadProgress() {
  var bar = document.getElementById('uploadProgress');
  if (bar) bar.style.display = 'none';
  var fill = document.getElementById('progressFill');
  if (fill) fill.style.width = '0%';
}

// ── Emoji panel ───────────────────────────────────────────────
var EMOJIS = ['😀','😂','🥰','😍','🤩','😎','🥳','🤔','😴','😭','😡','🤯','🥺','😤','🙄','😏','🤗','😬','🙏','👍','👎','❤️','💔','🔥','⚡','🎉','🎊','🎁','🎈','💯','✅','❌','👀','💪','🤝','👋','🙌','🤞','✌️','🫶','😆','🤣','😊','🥹','😇','🤭','🤫','🧐','🤓','😋','😜','😝','😛','🤑','🤠','😈','👻','💀','☠️','🤡'];

function initEmojiPanel(inputEl) {
  var panel = document.getElementById('emojiPanel');
  var btn   = document.getElementById('emojiBtn');
  if (!panel || !btn || panel.dataset.init) return;
  panel.dataset.init = '1';

  EMOJIS.forEach(function(em) {
    var item = document.createElement('div');
    item.className = 'emoji-item';
    item.textContent = em;
    item.addEventListener('click', function() {
      var pos = inputEl.selectionStart || 0;
      var val = inputEl.value;
      inputEl.value = val.slice(0, pos) + em + val.slice(pos);
      inputEl.focus();
      inputEl.setSelectionRange(pos + em.length, pos + em.length);
      inputEl.dispatchEvent(new Event('input'));
    });
    panel.appendChild(item);
  });

  btn.addEventListener('click', function(e) {
    e.stopPropagation();
    panel.classList.toggle('open');
  });
  document.addEventListener('click', function(e) {
    if (!panel.contains(e.target) && e.target !== btn) panel.classList.remove('open');
  });
}

// ── Send button state ─────────────────────────────────────────
function updateSendBtn(inputEl) {
  var btn = document.getElementById('sendBtn');
  if (!btn) return;
  btn.classList.toggle('active', inputEl.value.trim().length > 0);
}

// ── Auto-resize textarea ──────────────────────────────────────
function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

// ── Scroll to bottom ──────────────────────────────────────────
function scrollToBottom(smooth) {
  var area = document.getElementById('messagesArea');
  if (!area) return;
  area.scrollTo({ top: area.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
}

// ── Date/time helpers ─────────────────────────────────────────
function getDateLabel(timestamp) {
  if (!timestamp) return '';
  var d = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  var today     = new Date();
  var yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  var same = function(a, b) {
    return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
  };
  if (same(d, today))     return 'Today';
  if (same(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' });
}

function formatMsgTime(timestamp) {
  if (!timestamp) return '';
  var d = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return d.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', hour12:true });
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return '';
  var d      = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  var diffMs  = Date.now() - d.getTime();
  var diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1)  return 'just now';
  if (diffMin < 60) return diffMin + 'm ago';
  var diffH = Math.floor(diffMin / 60);
  if (diffH < 24)   return diffH + 'h ago';
  var diffD = Math.floor(diffH / 24);
  if (diffD < 7)    return diffD + 'd ago';
  return d.toLocaleDateString('en-US', { month:'short', day:'numeric' });
}

// ── Mobile sidebar ────────────────────────────────────────────
function initMobileSidebar() {
  var sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  document.addEventListener('click', function(e) {
    if (e.target.closest('#mobileMenuBtn')) sidebar.classList.toggle('open');
  });
  var chatArea = document.getElementById('chatArea');
  if (chatArea) chatArea.addEventListener('click', function() {
    if (window.innerWidth <= 768) sidebar.classList.remove('open');
  });
}

// ── Search filter ─────────────────────────────────────────────
function initSearchFilter() {
  var input = document.getElementById('searchInput');
  if (!input) return;
  input.addEventListener('input', function() {
    var q = input.value.toLowerCase().trim();
    document.querySelectorAll('.user-row').forEach(function(row) {
      var name = (row.querySelector('.user-row-name') || {}).textContent || '';
      row.style.display = (!q || name.toLowerCase().includes(q)) ? 'flex' : 'none';
    });
  });
}

// ── HTML escape ───────────────────────────────────────────────
function esc(str) {
  return String(str || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
