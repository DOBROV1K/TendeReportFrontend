import { createClient } from 'redis';

const lockKey = 'integration:tenders:running';
const resultPattern = 'celery-task-meta-*';
const tenderTask = 'integration.integrate_tenders';
const dailyInterval = 24 * 60 * 60 * 1000;
const retryInterval = 15 * 60 * 1000;
const failedTaskInterval = 60 * 60 * 1000;
const scheduleCheckInterval = 60 * 1000;

async function readRedis(url, read) {
  const client = createClient({
    url,
    socket: { connectTimeout: 2000, reconnectStrategy: false },
    disableOfflineQueue: true,
  });
  // Redis can emit an error while the corresponding command is being rejected.
  client.on('error', () => {});
  const timeout = setTimeout(() => {
    if (client.isOpen) client.destroy();
  }, 3500);

  try {
    await client.connect();
    return await read(client);
  } finally {
    clearTimeout(timeout);
    if (client.isOpen) client.destroy();
  }
}

async function latestResult(client) {
  let latest = null;
  let latestTime = -Infinity;
  for await (const keys of client.scanIterator({ MATCH: resultPattern, COUNT: 100 })) {
    if (!keys.length) continue;
    const values = await client.mGet(keys);
    for (const value of values) {
      if (!value) continue;
      let task;
      try {
        task = JSON.parse(value);
      } catch {
        continue;
      }
      if (!task?.task_id || (task.name && task.name !== tenderTask)) continue;
      if (!['SUCCESS', 'FAILURE', 'REVOKED'].includes(task.status)) continue;
      const time = Date.parse(task.date_done);
      if (!Number.isFinite(time) || time <= latestTime) continue;
      latestTime = time;
      latest = {
        id: task.task_id,
        outcome: task.status === 'SUCCESS' ? 'success' : 'failure',
        finishedAt: task.date_done,
      };
    }
  }
  return latest;
}

function scheduleCollection(server, apiTarget, readStatus) {
  const controller = new AbortController();
  const endpoint = new URL('/api/v1/tenders:integrate', apiTarget);
  let timer;
  let lastAttempt = -Infinity;

  async function check() {
    try {
      const now = Date.now();
      if (now - lastAttempt < retryInterval) return;
      const { running, latest } = await readStatus();
      if (controller.signal.aborted || running) return;

      const interval = latest?.outcome === 'failure' ? failedTaskInterval : dailyInterval;
      if (latest && now - Date.parse(latest.finishedAt) < interval) return;

      lastAttempt = now;
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
      const response = await fetch(endpoint, { method: 'POST', signal });
      if (!response.ok) throw new Error('Queue request failed');
    } catch {
      if (!controller.signal.aborted && Date.now() - lastAttempt < retryInterval) {
        server.config.logger.warn('TendeReport: не удалось запустить плановый сбор.');
      }
    } finally {
      if (!controller.signal.aborted) {
        timer = setTimeout(check, scheduleCheckInterval);
        timer.unref();
      }
    }
  }

  timer = setTimeout(check, 1000);
  timer.unref();
  server.httpServer.once('close', () => {
    controller.abort();
    clearTimeout(timer);
  });
}

export function collectionStatus({
  apiTarget,
  brokerUrl = 'redis://127.0.0.1:6379/0',
  resultUrl = 'redis://127.0.0.1:6379/1',
}) {
  let pendingRead;
  function readStatus() {
    pendingRead ??= Promise.all([
      readRedis(brokerUrl, client => client.exists(lockKey)),
      readRedis(resultUrl, latestResult),
    ]).then(([lock, latest]) => ({ running: Boolean(lock), latest })).finally(() => {
      pendingRead = undefined;
    });
    return pendingRead;
  }

  function register(server) {
    if (server.httpServer) scheduleCollection(server, apiTarget, readStatus);
    server.middlewares.use('/api/frontend/collection-status', async (request, response) => {
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      if (request.method !== 'GET') {
        response.statusCode = 405;
        response.setHeader('Allow', 'GET');
        response.end(JSON.stringify({ error: { message: 'Доступен только запрос GET.' } }));
        return;
      }

      try {
        const data = await readStatus();
        response.end(JSON.stringify({ data }));
      } catch {
        response.statusCode = 503;
        response.end(JSON.stringify({ error: { message: 'Статус сбора временно недоступен.' } }));
      }
    });
  }

  return { name: 'collection-status', configureServer: register, configurePreviewServer: register };
}
