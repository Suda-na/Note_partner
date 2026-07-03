const jwt = require('jsonwebtoken');
const axios = require('axios');
const config = require('./config');

const NOTE_SERVICE_BASE = config.noteService.baseUrl + config.noteService.apiPrefix;

function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwt.secret);
  } catch (err) {
    return null;
  }
}

function extractTokenFromUrl(url) {
  if (!url) return null;
  const queryIndex = url.indexOf('?');
  if (queryIndex === -1) return null;
  const query = url.substring(queryIndex + 1);
  const params = new URLSearchParams(query);
  return params.get('token');
}

async function canEditNote(userId, noteId) {
  try {
    const response = await axios.get(
      `${NOTE_SERVICE_BASE}/note/collab/${noteId}/can-edit`,
      {
        headers: { 'X-User-Id': String(userId) },
        timeout: 5000,
      }
    );
    return response.data && response.data.object === true;
  } catch (err) {
    console.error(
      `[auth] permission check failed for user ${userId} note ${noteId}:`,
      err.response?.status,
      err.response?.data?.message || err.message
    );
    return false;
  }
}

module.exports = {
  verifyToken,
  extractTokenFromUrl,
  canEditNote,
};
