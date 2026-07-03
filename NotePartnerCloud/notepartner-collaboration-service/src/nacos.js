const { NacosNamingClient } = require('nacos');
const config = require('./config');

let client = null;

async function register() {
  if (!config.nacos.serverAddr) {
    console.log('[nacos] registration skipped, no server address configured');
    return;
  }

  client = new NacosNamingClient({
    logger: {
      info: () => {},
      debug: () => {},
      warn: console.warn,
      error: console.error,
    },
    serverList: config.nacos.serverAddr,
    namespace: config.nacos.namespace,
  });

  await client.ready();
  await client.registerInstance(
    config.nacos.serviceName,
    {
      ip: config.nacos.ip,
      port: config.nacos.port,
      healthy: true,
      enabled: true,
      ephemeral: true,
    },
    config.nacos.group
  );

  console.log(
    `[nacos] registered ${config.nacos.serviceName} at ${config.nacos.ip}:${config.nacos.port}`
  );
}

async function deregister() {
  if (!client) return;
  try {
    await client.deregisterInstance(
      config.nacos.serviceName,
      {
        ip: config.nacos.ip,
        port: config.nacos.port,
      },
      config.nacos.group
    );
    console.log(`[nacos] deregistered ${config.nacos.serviceName}`);
  } catch (err) {
    console.error('[nacos] deregister failed:', err.message);
  }
}

module.exports = {
  register,
  deregister,
};
