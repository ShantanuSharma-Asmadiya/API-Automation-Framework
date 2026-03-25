import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

const playwrightBinary = process.platform === 'win32'
  ? path.resolve('node_modules/.bin/playwright.cmd')
  : path.resolve('node_modules/.bin/playwright');

const playwrightArgs = [
  'test',
  'tests/api/csv-api-tests.spec.ts',
  '--project=api',
  '--workers=1',
];

const testRun = process.platform === 'win32'
  ? spawnSync('cmd.exe', ['/c', playwrightBinary, ...playwrightArgs], {
    stdio: 'inherit',
    shell: false,
  })
  : spawnSync(playwrightBinary, playwrightArgs, {
    stdio: 'inherit',
    shell: false,
  });

const pdfExport = spawnSync(process.execPath, [path.resolve('scripts/export-api-dashboard-pdf.mjs')], {
  stdio: 'inherit',
  shell: false,
});

const shouldOpenReport = process.env.OPEN_API_DASHBOARD !== 'false';

if (pdfExport.status !== 0) {
  process.exit(pdfExport.status ?? 1);
}

if (shouldOpenReport) {
  openDashboard();
}

if (testRun.error) {
  console.error(testRun.error);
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
