import * as fs from 'fs';
import * as path from 'path';

export function setOutput(name, value) {
  const outputFile = process.env.GITHUB_OUTPUT;

  if (outputFile) {
    const delimiter = `ghadelimiter_${Date.now()}`;
    const output = `${name}<<${delimiter}\n${value}\n${delimiter}\n`;
    fs.appendFileSync(outputFile, output);
  } else {
    console.log(`::set-output name=${name}::${value}`);
  }
}

export function logInfo(message) {
  console.log(message);
}

export function logWarning(message) {
  console.log(`::warning::${message}`);
}

export function logError(message) {
  console.log(`::error::${message}`);
}

export function logDebug(message) {
  if (process.env.ACTIONS_STEP_DEBUG === 'true') {
    console.log(`::debug::${message}`);
  }
}

export function logGroup(title, fn) {
  console.log(`::group::${title}`);
  try {
    fn();
  } finally {
    console.log('::endgroup::');
  }
}

export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

export function truncate(str, maxLength = 100) {
  if (!str || str.length <= maxLength) {
    return str;
  }
  return str.substring(0, maxLength - 3) + '...';
}

export function parseRepository(repoString) {
  const parts = repoString.split('/');
  if (parts.length !== 2) {
    throw new Error(`Invalid repository format: ${repoString}. Expected owner/repo`);
  }
  return { owner: parts[0], repo: parts[1] };
}

export function sanitizeForShell(str) {
  return str.replace(/[`$\\]/g, '\\$&');
}
