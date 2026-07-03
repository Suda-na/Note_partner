const axios = require('axios');
const config = require('./config');

const NOTE_SERVICE_BASE = config.noteService.baseUrl + config.noteService.apiPrefix;

async function syncNoteToDatabase(noteId, content, userId) {
  try {
    await axios.put(
      `${NOTE_SERVICE_BASE}/note/collab/${noteId}/content`,
      { content: content || '' },
      {
        headers: { 'X-User-Id': String(userId) },
        timeout: 10000,
      }
    );
    console.log(`[sync] note ${noteId} synced to database by user ${userId}`);
  } catch (err) {
    console.error(
      `[sync] failed to sync note ${noteId}:`,
      err.response?.status,
      err.response?.data?.message || err.message
    );
    throw err;
  }
}

async function getNoteContent(commonNoteId) {
  try {
    const response = await axios.get(
      `${NOTE_SERVICE_BASE}/note/collab/${commonNoteId}/content`,
      { timeout: 5000 }
    );
    return response.data?.object ?? null;
  } catch (err) {
    console.error(
      `[sync] failed to get note content for ${commonNoteId}:`,
      err.response?.status,
      err.response?.data?.message || err.message
    );
    return null;
  }
}

async function createVersionSnapshot(noteId, userId, changeDescription = '自动保存') {
  try {
    await axios.post(
      `${NOTE_SERVICE_BASE}/note/versions/snapshot`,
      null,
      {
        params: { noteId, changeDescription },
        headers: { 'X-User-Id': String(userId) },
        timeout: 5000,
      }
    );
    console.log(`[version] snapshot created for note ${noteId} by user ${userId}`);
  } catch (err) {
    console.error(
      `[version] failed to create snapshot for ${noteId}:`,
      err.response?.status,
      err.response?.data?.message || err.message
    );
  }
}

module.exports = {
  syncNoteToDatabase,
  getNoteContent,
  createVersionSnapshot,
};
