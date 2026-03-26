import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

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
    ...(resolvedDataFile ? { API_TEST_DATA_FILE: resolvedDataFile } : {}),
  },
});

const shouldOpenReport = process.env.OPEN_API_DASHBOARD !== 'false';

if (testRun.error) {
  console.error(testRun.error);
}

const summaryPath = path.join(dashboardDir, 'summary.json');
const pdfPath = path.join(dashboardDir, 'report.pdf');

if (!fs.existsSync(summaryPath)) {
  process.exit(testRun.status ?? 1);
}

const pdfExport = spawnSync(process.execPath, [path.resolve('scripts/export-api-dashboard-pdf.mjs')], {
  stdio: 'inherit',
  shell: false,
});

if (pdfExport.status !== 0) {
  process.exit(pdfExport.status ?? 1);
}

if (!waitForFile(pdfPath, 5000)) {
  console.error(`Expected PDF report was not created at ${pdfPath}`);
  process.exit(1);
}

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

function waitForFile(targetPath, timeoutMs) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (fs.existsSync(targetPath)) {
      return true;
    }
  }

  return false;
}
