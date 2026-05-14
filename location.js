// ============================================================
// LOCATION.JS — Geolocation helpers (no ES modules)
// Globals available: showToast (from ui.js)
// ============================================================

function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.', 'error');
      reject(new Error('No geolocation support'));
      return;
    }

    showToast('Getting your location...', 'info');

    navigator.geolocation.getCurrentPosition(
      position => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
      },
      err => {
        let msg = 'Could not get your location.';
        switch (err.code) {
          case err.PERMISSION_DENIED:    msg = 'Location permission denied. Please enable it in browser settings.'; break;
          case err.POSITION_UNAVAILABLE: msg = 'Location information is unavailable.'; break;
          case err.TIMEOUT:              msg = 'Location request timed out.'; break;
        }
        showToast(msg, 'error');
        reject(new Error(msg));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}

function buildMapsUrl(lat, lng) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}&zoom=15`;
}
