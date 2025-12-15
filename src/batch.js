export function batchAlerts(alerts, batchSize, maxBatches = 0) {
  if (!alerts || alerts.length === 0) {
    return [];
  }

  const batches = [];
  for (let i = 0; i < alerts.length; i += batchSize) {
    batches.push(alerts.slice(i, i + batchSize));

    if (maxBatches > 0 && batches.length >= maxBatches) {
      break;
    }
  }

  return batches;
}

export function formatAlertsForDevin(alerts, repository, batchNumber, totalBatches, baseBranch, additionalInstructions) {
  const issuesList = alerts.map((alert, index) => {
    const location = alert.most_recent_instance?.location || {};
    const rule = alert.rule || {};

    return `
### Issue ${index + 1}: ${rule.id || 'Unknown Rule'}

**Severity:** ${rule.security_severity_level || rule.severity || 'Unknown'}
**File:** ${location.path || 'Unknown'}
**Line:** ${location.start_line || 'Unknown'}${location.end_line && location.end_line !== location.start_line ? `-${location.end_line}` : ''}

**Description:** ${rule.description || alert.most_recent_instance?.message?.text || 'No description available'}

**Message:** ${alert.most_recent_instance?.message?.text || 'No message available'}

${rule.help ? `**Help:** ${rule.help}` : ''}
`;
  }).join('\n---\n');

  const branchInstruction = baseBranch
    ? `Create a new branch from \`${baseBranch}\` for your fixes.`
    : 'Create a new branch from the default branch for your fixes.';

  const prompt = `# CodeQL Security Issue Fix Request

## Repository: ${repository}
## Batch: ${batchNumber} of ${totalBatches}
## Issues in this batch: ${alerts.length}

You are tasked with fixing CodeQL security issues in the repository \`${repository}\`.

${branchInstruction}

Please fix the following security issues and create a Pull Request with your changes:

${issuesList}

## Instructions:

1. Clone the repository if not already available
2. Create a new branch named \`fix/codeql-batch-${batchNumber}-${Date.now()}\`
3. For each issue:
   - Navigate to the specified file and line
   - Understand the security vulnerability
   - Implement a proper fix that addresses the root cause
   - Ensure the fix doesn't break existing functionality
4. Run any available tests to verify your changes
5. Create a Pull Request with:
   - A clear title mentioning CodeQL fixes
   - A description listing all issues fixed
   - Reference to the original CodeQL alerts

## Important Notes:
- Focus on security best practices
- Don't just suppress warnings - fix the underlying issues
- If a fix requires significant refactoring, document it in the PR
- If you cannot fix an issue safely, explain why in the PR description

${additionalInstructions ? `## Additional Instructions:\n${additionalInstructions}` : ''}
`;

  return prompt;
}

export function groupAlertsByFile(alerts) {
  const grouped = {};

  for (const alert of alerts) {
    const filePath = alert.most_recent_instance?.location?.path || 'unknown';
    if (!grouped[filePath]) {
      grouped[filePath] = [];
    }
    grouped[filePath].push(alert);
  }

  return grouped;
}

export function prioritizeAlerts(alerts) {
  const severityOrder = {
    'critical': 0,
    'high': 1,
    'medium': 2,
    'low': 3,
    'warning': 4,
    'note': 5,
    'error': 2,
  };

  return [...alerts].sort((a, b) => {
    const severityA = a.rule?.security_severity_level?.toLowerCase() ||
                      a.rule?.severity?.toLowerCase() ||
                      'medium';
    const severityB = b.rule?.security_severity_level?.toLowerCase() ||
                      b.rule?.severity?.toLowerCase() ||
                      'medium';

    const orderA = severityOrder[severityA] ?? 3;
    const orderB = severityOrder[severityB] ?? 3;

    return orderA - orderB;
  });
}
