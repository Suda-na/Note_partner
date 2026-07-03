const Y = require('yjs');
const Redis = require('ioredis');
const config = require('./config');

const redis = new Redis(config.redis);

const encode = (update) => Buffer.from(update).toString('base64');
const decode = (value) => (value ? Buffer.from(value, 'base64') : null);

class RedisPersistence {
  constructor(prefix = 'ydoc') {
    this.prefix = prefix;
  }

  key(docName) {
    return `${this.prefix}:${docName}`;
  }

  async bindState(docName, ydoc) {
    const key = this.key(docName);
    const stored = await redis.get(key);
    if (stored) {
      const update = decode(stored);
      if (update) {
        Y.applyUpdate(ydoc, new Uint8Array(update));
      }
    }

    ydoc.on('update', async (update) => {
      try {
        await redis.set(key, encode(update));
      } catch (err) {
        console.error(`[persistence] failed to save ydoc ${docName}:`, err.message);
      }
    });
  }

  async writeState(docName, ydoc) {
    const update = Y.encodeStateAsUpdate(ydoc);
    await redis.set(this.key(docName), encode(update));
  }
}

module.exports = {
  RedisPersistence,
  redis,
};
