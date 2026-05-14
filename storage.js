// ============================================================
// STORAGE.JS — Cloudinary file upload (no ES modules)
// Globals available: showToast, showUploadProgress, hideUploadProgress (from ui.js)
// ============================================================

const CLOUDINARY_CLOUD_NAME    = 'dwyg7nzkv';
const CLOUDINARY_UPLOAD_PRESET = 'kbuiuqxx';

const MAX_SIZES = {
  image: 10  * 1024 * 1024,
  audio: 20  * 1024 * 1024,
  video: 100 * 1024 * 1024,
  raw:   25  * 1024 * 1024
};

function getResourceType(file) {
  const mime = file.type;
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'video'; // Cloudinary routes audio via /video/
  return 'raw';
}

function detectFileType(file) {
  const mime = file.type;
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  return 'file';
}

function validateFile(file) {
  const resourceType = getResourceType(file);
  const limit        = MAX_SIZES[resourceType];
  if (file.size > limit) {
    const mb = (limit / 1024 / 1024).toFixed(0);
    showToast(`File too large. Max ${mb} MB for this type.`, 'error');
    return false;
  }
  return true;
}

function uploadToCloudinary(file, onProgress) {
  return new Promise((resolve, reject) => {
    const resourceType = getResourceType(file);
    const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;

    const formData = new FormData();
    formData.append('file',          file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder',        'chatflow');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);

    xhr.upload.addEventListener('progress', e => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    });

    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        try {
          const data = JSON.parse(xhr.responseText);
          resolve(data.secure_url);
        } catch {
          reject(new Error('Invalid response from Cloudinary'));
        }
      } else {
        try {
          const err = JSON.parse(xhr.responseText);
          reject(new Error(err.error?.message || `Upload failed (HTTP ${xhr.status})`));
        } catch {
          reject(new Error(`Upload failed (HTTP ${xhr.status})`));
        }
      }
    });

    xhr.addEventListener('error', () => reject(new Error('Network error. Check your connection.')));
    xhr.addEventListener('abort', () => reject(new Error('Upload cancelled.')));
    xhr.send(formData);
  });
}

async function uploadFile(file) {
  if (!validateFile(file)) throw new Error('Validation failed');

  const msgType  = detectFileType(file);
  const fileName = file.name;

  try {
    const url = await uploadToCloudinary(file, pct => {
      showUploadProgress(pct, `Uploading ${msgType}...`);
    });
    hideUploadProgress();
    return { url, type: msgType, fileName };
  } catch (err) {
    hideUploadProgress();
    throw err;
  }
}

async function handleFileInput(file, _chatId, _uid, onSuccess) {
  if (!file) return;
  try {
    const result = await uploadFile(file);
    onSuccess(result);
  } catch (err) {
    showToast('Upload failed: ' + err.message, 'error');
  }
}
