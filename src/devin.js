import { logInfo, logWarning, sleep } from './utils.js';

const DEVIN_API_BASE = 'https://api.devin.ai/v1';

export async function createDevinSession(apiToken, prompt) {
  const response = await fetch(`${DEVIN_API_BASE}/sessions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: prompt,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create Devin session: ${response.status} ${response.statusText} - ${errorText}`);
  }

  const data = await response.json();

  return {
    session_id: data.session_id,
    url: data.url || `https://app.devin.ai/sessions/${data.session_id}`,
  };
}

export async function getSessionStatus(apiToken, sessionId) {
  const response = await fetch(`${DEVIN_API_BASE}/sessions/${sessionId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to get session status: ${response.status} ${response.statusText} - ${errorText}`);
  }

  return response.json();
}

export async function waitForSession(apiToken, sessionId, options = {}) {
  const {
    pollInterval = 60000,
    maxWaitTime = 3600000,
    onStatusUpdate = null,
  } = options;

  const startTime = Date.now();
  let lastStatus = null;

  while (true) {
    const elapsed = Date.now() - startTime;

    if (elapsed > maxWaitTime) {
      logWarning(`Session ${sessionId} did not complete within ${maxWaitTime / 1000}s timeout`);
      return {
        session_id: sessionId,
        status: 'timeout',
        pull_request_url: null,
      };
    }

    try {
      const session = await getSessionStatus(apiToken, sessionId);
      const currentStatus = session.status_enum;

      if (currentStatus !== lastStatus) {
        logInfo(`Session ${sessionId} status: ${currentStatus}`);
        lastStatus = currentStatus;

        if (onStatusUpdate) {
          onStatusUpdate(session);
        }
      }

      if (currentStatus === 'finished' || currentStatus === 'stopped') {
        const prUrl = extractPullRequestUrl(session);
        return {
          session_id: sessionId,
          status: currentStatus,
          pull_request_url: prUrl,
          session_data: session,
        };
      }

      if (currentStatus === 'failed' || currentStatus === 'error') {
        logWarning(`Session ${sessionId} failed with status: ${currentStatus}`);
        return {
          session_id: sessionId,
          status: currentStatus,
          pull_request_url: null,
          session_data: session,
        };
      }

    } catch (error) {
      logWarning(`Error checking session status: ${error.message}. Retrying...`);
    }

    await sleep(pollInterval);
  }
}

function extractPullRequestUrl(session) {
  if (session.pull_request_url) {
    return session.pull_request_url;
  }

  if (session.structured_output?.pull_request_url) {
    return session.structured_output.pull_request_url;
  }

  if (session.structured_output?.pr_url) {
    return session.structured_output.pr_url;
  }

  const prUrlPattern = /https:\/\/github\.com\/[^\/]+\/[^\/]+\/pull\/\d+/g;

  if (session.result) {
    const matches = session.result.match(prUrlPattern);
    if (matches && matches.length > 0) {
      return matches[matches.length - 1];
    }
  }

  return null;
}

export async function sendMessageToSession(apiToken, sessionId, message) {
  const response = await fetch(`${DEVIN_API_BASE}/sessions/${sessionId}/messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: message,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to send message to session: ${response.status} ${response.statusText} - ${errorText}`);
  }

  return response.json();
}
