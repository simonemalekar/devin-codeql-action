import { fetchCodeQLAlerts } from './github.js';
import { createDevinSession, waitForSession } from './devin.js';
import { batchAlerts, formatAlertsForDevin } from './batch.js';
import { setOutput, logInfo, logError, logWarning } from './utils.js';

async function main() {
  try {
    const config = {
      githubToken: process.env.GITHUB_TOKEN,
      devinApiToken: process.env.DEVIN_API_TOKEN,
      repository: process.env.INPUT_REPOSITORY,
      batchSize: parseInt(process.env.INPUT_BATCH_SIZE || '5', 10),
      maxBatches: parseInt(process.env.INPUT_MAX_BATCHES || '0', 10),
      severity: process.env.INPUT_SEVERITY || '',
      dryRun: process.env.INPUT_DRY_RUN === 'true',
      waitForCompletion: process.env.INPUT_WAIT_FOR_COMPLETION !== 'false',
      baseBranch: process.env.INPUT_BASE_BRANCH || '',
      additionalInstructions: process.env.INPUT_ADDITIONAL_INSTRUCTIONS || '',
    };

    if (!config.githubToken) {
      throw new Error('GITHUB_TOKEN is required');
    }
    if (!config.devinApiToken && !config.dryRun) {
      throw new Error('DEVIN_API_TOKEN is required (unless dry-run mode is enabled)');
    }
    if (!config.repository) {
      throw new Error('Repository is required');
    }

    logInfo(`Starting CodeQL issue fixer for ${config.repository}`);
    logInfo(`Batch size: ${config.batchSize}, Max batches: ${config.maxBatches || 'unlimited'}`);

    const severityFilter = config.severity
      ? config.severity.split(',').map(s => s.trim().toLowerCase())
      : [];

    logInfo('Fetching CodeQL alerts...');
    const alerts = await fetchCodeQLAlerts(config.githubToken, config.repository, severityFilter);

    if (alerts.length === 0) {
      logInfo('No CodeQL alerts found matching the criteria');
      setOutput('sessions-created', '[]');
      setOutput('prs-created', '[]');
      setOutput('issues-found', '0');
      setOutput('batches-processed', '0');
      return;
    }

    logInfo(`Found ${alerts.length} CodeQL alerts`);
    setOutput('issues-found', alerts.length.toString());

    const batches = batchAlerts(alerts, config.batchSize, config.maxBatches);
    logInfo(`Created ${batches.length} batches for processing`);

    if (config.dryRun) {
      logInfo('Dry run mode - not creating Devin sessions');
      logInfo('Alerts that would be processed:');
      batches.forEach((batch, index) => {
        logInfo(`\nBatch ${index + 1}:`);
        batch.forEach(alert => {
          logInfo(`  - ${alert.rule.id}: ${alert.most_recent_instance.location.path}:${alert.most_recent_instance.location.start_line}`);
        });
      });
      setOutput('sessions-created', '[]');
      setOutput('prs-created', '[]');
      setOutput('batches-processed', batches.length.toString());
      return;
    }

    const sessionsCreated = [];
    const prsCreated = [];

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const batchNumber = i + 1;

      logInfo(`\nProcessing batch ${batchNumber}/${batches.length} (${batch.length} issues)...`);

      const prompt = formatAlertsForDevin(
        batch,
        config.repository,
        batchNumber,
        batches.length,
        config.baseBranch,
        config.additionalInstructions
      );

      try {
        const session = await createDevinSession(config.devinApiToken, prompt);
        logInfo(`Created Devin session: ${session.url}`);
        sessionsCreated.push(session.url);

        if (config.waitForCompletion) {
          logInfo(`Waiting for Devin session to complete...`);
          const result = await waitForSession(config.devinApiToken, session.session_id);

          if (result.pull_request_url) {
            logInfo(`PR created: ${result.pull_request_url}`);
            prsCreated.push(result.pull_request_url);
          } else {
            logWarning(`Session completed but no PR URL found for batch ${batchNumber}`);
          }
        }
      } catch (error) {
        logError(`Failed to process batch ${batchNumber}: ${error.message}`);
      }
    }

    setOutput('sessions-created', JSON.stringify(sessionsCreated));
    setOutput('prs-created', JSON.stringify(prsCreated));
    setOutput('batches-processed', batches.length.toString());

    logInfo('\n=== Summary ===');
    logInfo(`Total issues found: ${alerts.length}`);
    logInfo(`Batches processed: ${batches.length}`);
    logInfo(`Devin sessions created: ${sessionsCreated.length}`);
    if (config.waitForCompletion) {
      logInfo(`PRs created: ${prsCreated.length}`);
    }

  } catch (error) {
    logError(`Action failed: ${error.message}`);
    process.exit(1);
  }
}

main();
