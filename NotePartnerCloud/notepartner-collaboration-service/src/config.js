require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

module.exports = {
  port: parseInt(process.env.PORT || '8082', 10),
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '7', 10),
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
  },
  noteService: {
    baseUrl: process.env.NOTE_SERVICE_URL || 'http://localhost:8083',
    apiPrefix: process.env.NOTE_SERVICE_API_PREFIX || '/api/v1',
  },
  nacos: {
    serverAddr: process.env.NACOS_SERVER_ADDR || '192.168.148.1:8848',
    namespace: process.env.NACOS_NAMESPACE || '',
    group: process.env.NACOS_GROUP || 'NOTEPARTNER_GROUP',
    serviceName: 'notepartner-collaboration-service',
    ip: process.env.NACOS_IP || '127.0.0.1',
    port: parseInt(process.env.PORT || '8082', 10),
  },
  logLevel: process.env.LOG_LEVEL || 'info',
};
