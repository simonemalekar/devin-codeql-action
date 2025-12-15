import { Octokit } from '@octokit/rest';
import { logInfo, logWarning } from './utils.js';

export async function fetchCodeQLAlerts(token, repository, severityFilter = []) {
  const octokit = new Octokit({ auth: token });
  const [owner, repo] = repository.split('/');

  if (!owner || !repo) {
    throw new Error(`Invalid repository format: ${repository}. Expected owner/repo`);
  }

  const alerts = [];
  let page = 1;
  const perPage = 100;

  logInfo(`Fetching CodeQL alerts from ${owner}/${repo}...`);

  while (true) {
    try {
      const response = await octokit.rest.codeScanning.listAlertsForRepo({
        owner,
        repo,
        state: 'open',
        per_page: perPage,
        page,
      });

      if (response.data.length === 0) {
        break;
      }

      alerts.push(...response.data);
      logInfo(`Fetched page ${page} (${response.data.length} alerts)`);

      if (response.data.length < perPage) {
        break;
      }

      page++;
    } catch (error) {
      if (error.status === 404) {
        throw new Error(
          `Could not access CodeQL alerts for ${repository}. ` +
          'Make sure CodeQL is enabled and the token has the required permissions (security_events scope).'
        );
      }
      if (error.status === 403) {
        throw new Error(
          `Access denied to CodeQL alerts for ${repository}. ` +
          'The token may lack the required permissions or the repository may not have CodeQL enabled.'
        );
      }
      throw error;
    }
  }

  let filteredAlerts = alerts;
  if (severityFilter.length > 0) {
    filteredAlerts = alerts.filter(alert => {
      const alertSeverity = alert.rule?.security_severity_level?.toLowerCase() ||
                           alert.rule?.severity?.toLowerCase() ||
                           '';
      return severityFilter.includes(alertSeverity);
    });
    logInfo(`Filtered to ${filteredAlerts.length} alerts matching severity: ${severityFilter.join(', ')}`);
  }

  return filteredAlerts;
}

export async function getDefaultBranch(token, repository) {
  const octokit = new Octokit({ auth: token });
  const [owner, repo] = repository.split('/');

  try {
    const response = await octokit.rest.repos.get({ owner, repo });
    return response.data.default_branch;
  } catch (error) {
    logWarning(`Could not fetch default branch: ${error.message}. Using 'main' as fallback.`);
    return 'main';
  }
}

export async function getAlertDetails(token, repository, alertNumber) {
  const octokit = new Octokit({ auth: token });
  const [owner, repo] = repository.split('/');

  const response = await octokit.rest.codeScanning.getAlert({
    owner,
    repo,
    alert_number: alertNumber,
  });

  return response.data;
}
