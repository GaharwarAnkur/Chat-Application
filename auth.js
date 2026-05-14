// ============================================================
// AUTH.JS — Firebase Auth helpers (no ES modules)
// Globals available: auth, db  (from firebase-config.js)
// ============================================================

let currentUser = null;

// ── Auth guard for chat.html ──────────────────────────────────
function initAuth(onReady) {
  auth.onAuthStateChanged(async user => {
    if (!user) {
      window.location.href = 'index.html';
      return;
    }
    currentUser = user;

    // Write/refresh user document (5s timeout so a Firestore hang never blocks boot)
    try {
      await Promise.race([
        db.collection('users').doc(user.uid).set({
          name:     user.displayName || 'User',
          email:    user.email,
          photoURL: user.photoURL  || '',
          bio:      'Hey there! I am using ChatFlow',
          status:   'online',
          lastSeen: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }),
        new Promise(function(_, reject) {
          setTimeout(function() { reject(new Error('Firestore write timed out')); }, 5000);
        })
      ]);
    } catch (e) {
      console.warn('Could not update user status:', e.message);
    }

    onReady(user);
    initHeartbeat(user.uid);
  });
}

// ── Heartbeat — keeps status:online while tab is open ────────
function initHeartbeat(uid) {
  var ts = function() { return firebase.firestore.FieldValue.serverTimestamp(); };

  function markOnline() {
    db.collection('users').doc(uid).update({ status: 'online', lastSeen: ts() }).catch(function(){});
  }

  // Pulse every 60 seconds
  setInterval(function() {
    if (document.visibilityState !== 'hidden') markOnline();
  }, 60000);

  // Tab hidden → offline; tab visible → online
  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'hidden') markOffline(uid);
    else markOnline();
  });

  // Best-effort fallback for desktop browsers
  window.addEventListener('beforeunload', function() { markOffline(uid); });
}

async function markOffline(uid) {
  try {
    await db.collection('users').doc(uid).update({
      status:   'offline',
      lastSeen: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch (_) {}
}

async function logout() {
  if (currentUser) await markOffline(currentUser.uid);
  await auth.signOut();
  window.location.href = 'index.html';
}

// ── Helpers ───────────────────────────────────────────────────
function getInitials(name) {
  return (name || '')
    .trim().split(' ').filter(Boolean)
    .slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function getAvatarClass(seed) {
  let hash = 0;
  for (let i = 0; i < (seed || '').length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) & 0xffffffff;
  }
  return 'av-' + (Math.abs(hash) % 8);
}
