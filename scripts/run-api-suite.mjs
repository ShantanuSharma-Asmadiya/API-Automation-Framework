import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const playwrightCli = path.resolve('node_modules/playwright/cli.js');
const rawResultsDir = path.resolve('api-test-results/raw');
const dashboardDir = path.resolve('api-test-results/dashboard');
const requestedDataFile = process.argv[2];
const resolvedDataFile = requestedDataFile ? path.resolve(requestedDataFile) : undefined;

const playwrightArgs = [
  'test',
  'tests/api/csv-api-tests.spec.ts',
  '--project=api',
  '--workers=1',
];

removeDirectoryIfPresent(rawResultsDir);
removeDirectoryIfPresent(dashboardDir);

const testRun = spawnSync(process.execPath, [playwrightCli, ...playwrightArgs], {
  stdio: 'inherit',
  shell: false,
  env: {
    ...process.env,
    PLAYWRIGHT_HTML_OPEN: 'never',
    ...(resolvedDataFile ? { API_TEST_DATA_FILE: resolvedDataFile } : {}),
  },
});

const shouldOpenReport = process.env.OPEN_API_DASHBOARD !== 'false';

if (testRun.error) {
  console.error(testRun.error);
}

const summaryPath = path.join(dashboardDir, 'summary.json');
const pdfPath = path.join(dashboardDir, 'report.pdf');
const htmlPath = path.join(dashboardDir, 'index.html');

if (!fs.existsSync(summaryPath)) {
  writeFallbackDashboard(summaryPath, path.join(dashboardDir, 'index.html'), resolvedDataFile, testRun);
}

const pdfExport = spawnSync(process.execPath, [path.resolve('scripts/export-api-dashboard-pdf.mjs')], {
  stdio: 'inherit',
  shell: false,
});

if (pdfExport.status !== 0) {
  process.exit(pdfExport.status ?? 1);
}

const requiredArtifacts = [summaryPath, htmlPath, pdfPath];

if (!waitForFiles(requiredArtifacts, 8000)) {
  console.error(`Expected report artifacts were not all created in ${dashboardDir}`);
  process.exit(1);
}

copyArtifactsToDownloads(requiredArtifacts);

if (shouldOpenReport) {
  openDashboard();
}

process.exit(testRun.status ?? 1);

function openDashboard() {
  const pidFile = path.resolve('api-test-results/dashboard/server.pid');
  const serverScript = path.resolve('scripts/serve-api-dashboard.mjs');
  const dashboardUrl = 'http://127.0.0.1:4177';

  if (!isDashboardServerRunning(pidFile)) {
    if (process.platform === 'win32') {
      spawnSync('cmd.exe', ['/c', 'start', '""', process.execPath, serverScript], {
        stdio: 'ignore',
        shell: false,
        detached: true,
      });
    } else {
      spawnSync(process.execPath, [serverScript], {
        stdio: 'ignore',
        shell: false,
        detached: true,
      });
    }
  }

  if (process.platform === 'win32') {
    spawnSync('cmd.exe', ['/c', 'start', '""', dashboardUrl], {
      stdio: 'ignore',
      shell: false,
    });
  } else if (process.platform === 'darwin') {
    spawnSync('open', [dashboardUrl], { stdio: 'ignore', shell: false });
  } else {
    spawnSync('xdg-open', [dashboardUrl], { stdio: 'ignore', shell: false });
  }
}

function isDashboardServerRunning(pidFile) {
  if (!fs.existsSync(pidFile)) {
    return false;
  }

  const pid = Number(fs.readFileSync(pidFile, 'utf-8'));
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }

  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function removeDirectoryIfPresent(targetDirectory) {
  if (fs.existsSync(targetDirectory)) {
    fs.rmSync(targetDirectory, { recursive: true, force: true });
  }
}

function waitForFiles(targetPaths, timeoutMs) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (targetPaths.every((targetPath) => fs.existsSync(targetPath))) {
      return true;
    }
  }

  return false;
}

function writeFallbackDashboard(summaryPath, htmlPath, dataFilePath, testRun) {
  fs.mkdirSync(path.dirname(summaryPath), { recursive: true });

  const summary = {
    generatedAt: new Date().toISOString(),
    sourceFile: path.basename(dataFilePath ?? 'api-tests.csv'),
    total: 1,
    totalRows: 0,
    enabled: 0,
    blocked: 0,
    passed: 0,
    failed: 1,
    results: [
      {
        testCase: {
          name: 'Framework Precheck - Dashboard Generation Fallback',
          method: 'N/A',
          url: dataFilePath ?? 'api-tests.csv',
          headers: {},
          body: null,
          expectedHttpStatus: 0,
          expectedResponse: null,
          enabled: true,
          tags: ['framework', 'fallback', 'reporting'],
          sourceRowNumber: 0,
        },
        passed: false,
        durationMs: 0,
        failureReason: buildFallbackReason(testRun),
        responseBody: {
          issue: 'report-generation-fallback',
          detail: 'The normal dashboard writer did not produce summary.json, so the runner created this fallback report.',
          exitCode: testRun.status ?? 1,
        },
        runAt: new Date().toISOString(),
      },
    ],
    blockedResults: [],
  };

  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf-8');
  fs.writeFileSync(htmlPath, buildFallbackHtml(summary), 'utf-8');
}

function buildFallbackReason(testRun) {
  if (testRun.error) {
    return `Bulk API run failed before the standard dashboard could be written: ${String(testRun.error)}`;
  }

  return `Bulk API run exited before the standard dashboard could be written. Exit code: ${testRun.status ?? 1}.`;
}

function buildFallbackHtml(summary) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>API Automation Dashboard</title>
  <style>
    body { font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif; margin: 32px; background: #fbf8f0; color: #3b352d; }
    .card { max-width: 960px; margin: 0 auto; background: #fdfbf6; border: 1px solid #dbcea5; border-radius: 16px; padding: 24px; }
    h1 { margin-top: 0; }
    .meta { color: #746b5a; margin-bottom: 8px; }
    pre { background: #f7f2e7; padding: 16px; border-radius: 12px; white-space: pre-wrap; word-break: break-word; }
    .button { display: inline-block; margin-top: 12px; padding: 10px 16px; border-radius: 999px; text-decoration: none; color: #fff; background: #6f7a5f; }
  </style>
</head>
<body>
  <div class="card">
    <h1>API Automation Dashboard</h1>
    <div class="meta">Source File: ${escapeHtml(summary.sourceFile)}</div>
    <div class="meta">Generated: ${escapeHtml(summary.generatedAt)}</div>
    <div class="meta">Fallback dashboard created by runner because the standard dashboard was not available.</div>
    <a class="button" href="./report.pdf" download="api-automation-report.pdf">Download PDF Report</a>
    <h2>Failure Summary</h2>
    <pre>${escapeHtml(summary.results[0].failureReason)}</pre>
  </div>
</body>
</html>`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function copyArtifactsToDownloads(artifactPaths) {
  const downloadsDirectory = path.join(os.homedir(), 'Downloads');

  if (!fs.existsSync(downloadsDirectory)) {
    return;
  }

  const fileNameMap = new Map([
    [summaryPath, 'api-automation-summary.json'],
    [htmlPath, 'api-automation-dashboard.html'],
    [pdfPath, 'api-automation-report.pdf'],
  ]);

  for (const artifactPath of artifactPaths) {
    if (!fs.existsSync(artifactPath)) {
      continue;
    }

    const targetFileName = fileNameMap.get(artifactPath);
    if (!targetFileName) {
      continue;
    }

    fs.copyFileSync(artifactPath, path.join(downloadsDirectory, targetFileName));
  }
}
