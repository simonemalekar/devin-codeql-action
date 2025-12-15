# Devin CodeQL Fixer

A GitHub Action that automatically identifies and fixes CodeQL security issues using [Devin AI](https://devin.ai). It processes issues in batches and creates a separate Pull Request for each batch of fixes.

## Features

- Automatically fetches open CodeQL alerts from your repository
- Groups issues into configurable batches for manageable PRs
- Uses Devin AI to analyze and fix security vulnerabilities
- Creates separate PRs for each batch of fixes
- Supports filtering by severity level
- Dry-run mode for previewing what would be fixed
- Configurable wait behavior for CI/CD pipelines

## Prerequisites

1. **CodeQL must be enabled** on your repository with alerts available
2. **Devin API token** - Get one from [Devin](https://devin.ai)
3. **GitHub token** with `security_events` scope to read CodeQL alerts

## Usage

### Basic Usage

```yaml
name: Fix CodeQL Issues

on:
  schedule:
    - cron: '0 0 * * 0'  # Weekly on Sunday
  workflow_dispatch:

jobs:
  fix-issues:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      security-events: read

    steps:
      - name: Fix CodeQL Issues with Devin
        uses: your-org/devin-codeql-action@v1
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          devin-api-token: ${{ secrets.DEVIN_API_TOKEN }}
```

### Advanced Usage

```yaml
- name: Fix CodeQL Issues with Devin
  uses: your-org/devin-codeql-action@v1
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    devin-api-token: ${{ secrets.DEVIN_API_TOKEN }}
    batch-size: '10'
    max-batches: '5'
    severity: 'critical,high'
    dry-run: 'false'
    wait-for-completion: 'true'
    base-branch: 'develop'
    additional-instructions: |
      Follow the project's ESLint configuration.
      Ensure all tests pass before creating the PR.
```

## Inputs

| Input | Description | Required | Default |
|-------|-------------|----------|---------|
| `github-token` | GitHub token with access to CodeQL alerts | Yes | - |
| `devin-api-token` | Devin API token for creating fix sessions | Yes | - |
| `repository` | Target repository (owner/repo format) | No | Current repository |
| `batch-size` | Number of issues to fix per batch/PR | No | `5` |
| `max-batches` | Maximum batches to process (0 = unlimited) | No | `0` |
| `severity` | Filter by severity (comma-separated) | No | All severities |
| `dry-run` | Preview mode - don't create Devin sessions | No | `false` |
| `wait-for-completion` | Wait for Devin to finish before completing | No | `true` |
| `base-branch` | Base branch for PRs | No | Repository default |
| `additional-instructions` | Extra instructions for Devin | No | - |

### Severity Values

You can filter alerts by the following severity levels:
- `critical`
- `high`
- `medium`
- `low`
- `warning`
- `note`
- `error`

## Outputs

| Output | Description |
|--------|-------------|
| `sessions-created` | JSON array of Devin session URLs |
| `prs-created` | JSON array of PR URLs created by Devin |
| `issues-found` | Total number of CodeQL issues found |
| `batches-processed` | Number of batches processed |

### Using Outputs

```yaml
- name: Fix CodeQL Issues
  id: fix
  uses: your-org/devin-codeql-action@v1
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    devin-api-token: ${{ secrets.DEVIN_API_TOKEN }}

- name: Report Results
  run: |
    echo "Issues found: ${{ steps.fix.outputs.issues-found }}"
    echo "PRs created: ${{ steps.fix.outputs.prs-created }}"
```

## Example Workflows

### Run After CodeQL Analysis

```yaml
name: Auto-fix After CodeQL

on:
  workflow_run:
    workflows: ["CodeQL"]
    types: [completed]

jobs:
  fix-issues:
    runs-on: ubuntu-latest
    if: ${{ github.event.workflow_run.conclusion == 'success' }}
    permissions:
      contents: read
      security-events: read

    steps:
      - uses: your-org/devin-codeql-action@v1
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          devin-api-token: ${{ secrets.DEVIN_API_TOKEN }}
          severity: 'critical,high'
          max-batches: '2'
```

### Manual Trigger with Options

```yaml
name: Fix CodeQL Issues

on:
  workflow_dispatch:
    inputs:
      batch_size:
        description: 'Issues per batch'
        default: '5'
      dry_run:
        description: 'Dry run mode'
        type: boolean
        default: false

jobs:
  fix-issues:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      security-events: read

    steps:
      - uses: your-org/devin-codeql-action@v1
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          devin-api-token: ${{ secrets.DEVIN_API_TOKEN }}
          batch-size: ${{ inputs.batch_size }}
          dry-run: ${{ inputs.dry_run }}
```

## How It Works

1. **Fetch Alerts**: The action queries the GitHub Code Scanning API to get all open CodeQL alerts for your repository.

2. **Batch Processing**: Alerts are grouped into batches based on the `batch-size` parameter. This ensures each PR contains a manageable number of fixes.

3. **Devin Sessions**: For each batch, a Devin session is created with detailed instructions about the security issues, including file paths, line numbers, and descriptions.

4. **PR Creation**: Devin analyzes each issue, implements fixes, and creates a Pull Request with all changes for that batch.

5. **Reporting**: The action outputs information about created sessions and PRs for downstream workflow steps.

## Permissions

The GitHub token needs the following permissions:
- `security-events: read` - To access CodeQL alerts
- `contents: read` - To read repository content

If you want Devin to create PRs directly (without forking), ensure Devin has write access to your repository.

## Troubleshooting

### No alerts found
- Ensure CodeQL is enabled and has completed at least one analysis
- Check that the token has `security_events` scope
- Verify the repository name is correct

### Session creation fails
- Verify your Devin API token is valid
- Check Devin API status at [status.devin.ai](https://status.devin.ai)

### PRs not being created
- Ensure Devin has repository access
- Check the Devin session logs for errors
- Verify the base branch exists

## License

MIT License - see [LICENSE](LICENSE) for details.

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.
