import * as fs from 'fs';
import * as path from 'path';
import type { ApiTestCase } from './ApiTestDataLoader';

export interface ApiExecutionResult {
  testCase: ApiTestCase;
  passed: boolean;
  httpStatus?: number;
  durationMs: number;
  failureReason?: string;
  responseBody?: unknown;
  businessStatus?: string | number;
  runAt: string;
}

export interface BlockedApiTestCase {
  testCase: ApiTestCase;
  reason: string;
}

export interface ApiDashboardSummary {
  generatedAt: string;
  sourceFile: string;
  total: number;
  totalRows: number;
  enabled: number;
  blocked: number;
  passed: number;
  failed: number;
  results: ApiExecutionResult[];
  blockedResults: BlockedApiTestCase[];
}

export function writeApiDashboard(summary: ApiDashboardSummary, outputDirectory: string): string {
  fs.mkdirSync(outputDirectory, { recursive: true });

  const jsonPath = path.join(outputDirectory, 'summary.json');
  const htmlPath = path.join(outputDirectory, 'index.html');

  fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2), 'utf-8');
  fs.writeFileSync(htmlPath, buildDashboardHtml(summary), 'utf-8');

  return htmlPath;
}

function buildDashboardHtml(summary: ApiDashboardSummary): string {
  const totalApiCount = summary.totalRows === 0 ? summary.total : summary.totalRows;
  const passRate = totalApiCount === 0 ? 0 : Math.round((summary.passed / totalApiCount) * 100);
  const rows = summary.results.map((result) => renderResultRow(result)).join('\n');
  const blockedRows = summary.blockedResults.map((result) => renderBlockedRow(result)).join('\n');
  const generatedAtIst = formatIst(summary.generatedAt);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>API Automation Dashboard</title>
  <style>
    :root {
      --bg: #f7f2e7;
      --panel: #fdfbf6;
      --panel-strong: #dbcea5;
      --text: #3b352d;
      --muted: #746b5a;
      --pass: #4f7a4a;
      --fail: #a03a13;
      --accent: #6f7a5f;
      --border: #dbcea5;
      --shadow: 0 18px 40px rgba(138, 118, 80, 0.10);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
      color: var(--text);
      background:
        radial-gradient(circle at top left, rgba(142, 151, 125, 0.18), transparent 26%),
        radial-gradient(circle at top right, rgba(245, 130, 74, 0.14), transparent 22%),
        linear-gradient(180deg, #fbf8f0 0%, var(--bg) 100%);
    }
    .wrap {
      width: min(1180px, calc(100% - 32px));
      margin: 32px auto 48px;
    }
    .hero {
      background: linear-gradient(135deg, #6f7a5f, #8a7650);
      color: #fdfbf6;
      border-radius: 24px;
      padding: 28px;
      box-shadow: var(--shadow);
    }
    .hero h1 {
      margin: 0 0 8px;
      font-size: clamp(28px, 4vw, 42px);
      letter-spacing: 0.02em;
    }
    .hero p {
      margin: 0;
      color: rgba(253, 251, 246, 0.88);
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
      margin-top: 20px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 18px;
    }
    .button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0 18px;
      border-radius: 999px;
      border: 1px solid rgba(253, 251, 246, 0.40);
      color: #fdfbf6;
      text-decoration: none;
      font-weight: 700;
      background: rgba(253, 251, 246, 0.14);
      backdrop-filter: blur(6px);
    }
    .button.secondary {
      color: var(--text);
      border-color: var(--border);
      background: var(--panel);
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 20px;
      box-shadow: var(--shadow);
    }
    .stat-label {
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--muted);
    }
    .stat-value {
      margin-top: 8px;
      font-size: 34px;
      font-weight: 700;
    }
    .pass { color: var(--pass); }
    .fail { color: var(--fail); }
    .section-title {
      margin: 28px 0 12px;
      font-size: 20px;
    }
    .results {
      overflow: hidden;
      border-radius: 20px;
      border: 1px solid var(--border);
      box-shadow: var(--shadow);
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      background: var(--panel);
    }
    th, td {
      padding: 16px;
      vertical-align: top;
      border-bottom: 1px solid var(--border);
      text-align: left;
    }
    th {
      background: var(--panel-strong);
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--muted);
    }
    tr:last-child td {
      border-bottom: none;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .badge.pass {
      background: rgba(79, 122, 74, 0.14);
      color: var(--pass);
    }
    .badge.fail {
      background: rgba(160, 58, 19, 0.12);
      color: var(--fail);
    }
    .meta {
      color: var(--muted);
      font-size: 13px;
    }
    pre {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
      background: rgba(31, 41, 55, 0.05);
      padding: 12px;
      border-radius: 12px;
      font-size: 12px;
      max-height: 240px;
      overflow: auto;
    }
    .empty {
      padding: 32px;
      text-align: center;
      color: var(--muted);
      background: var(--panel);
    }
    @media (max-width: 760px) {
      th:nth-child(3),
      td:nth-child(3),
      th:nth-child(7),
      td:nth-child(7),
      th:nth-child(8),
      td:nth-child(8) {
        display: none;
      }
      .wrap {
        width: min(100% - 20px, 1180px);
        margin-top: 20px;
      }
      .hero, .card, th, td {
        padding: 14px;
      }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <section class="hero">
      <h1>API Automation Dashboard</h1>
      <p>Spreadsheet-driven execution summary for ${escapeHtml(summary.sourceFile)}</p>
      <div class="actions">
        <a class="button" href="./report.pdf" download="api-automation-report.pdf">Download PDF Report</a>
        <a class="button" href="./summary.json" download="api-automation-summary.json">Download JSON Summary</a>
      </div>
    </section>

    <section class="stats">
      <article class="card">
        <div class="stat-label">Total APIs</div>
        <div class="stat-value">${summary.totalRows}</div>
      </article>
      <article class="card">
        <div class="stat-label">Enabled APIs</div>
        <div class="stat-value">${summary.enabled}</div>
      </article>
      <article class="card">
        <div class="stat-label">Blocked APIs</div>
        <div class="stat-value">${summary.blocked}</div>
      </article>
      <article class="card">
        <div class="stat-label">Passed</div>
        <div class="stat-value pass">${summary.passed}</div>
      </article>
      <article class="card">
        <div class="stat-label">Failed</div>
        <div class="stat-value fail">${summary.failed}</div>
      </article>
      <article class="card">
        <div class="stat-label">Pass Rate</div>
        <div class="stat-value">${passRate}%</div>
      </article>
    </section>

    <h2 class="section-title">Run Details</h2>
    <div class="card">
      <div class="meta">Generated: ${escapeHtml(generatedAtIst)} (IST)</div>
      <div class="meta">Data Source: ${escapeHtml(summary.sourceFile)}</div>
      <div class="meta">Execution Scope: ${summary.enabled} enabled of ${summary.totalRows} total APIs</div>
    </div>

    <h2 class="section-title">Executed Results</h2>
    <div class="results">
      ${summary.results.length === 0 ? '<div class="empty">No API tests were executed.</div>' : `
      <table>
        <thead>
          <tr>
            <th>Test</th>
            <th>Status</th>
            <th>Request</th>
            <th>Payload</th>
            <th>HTTP</th>
            <th>Duration</th>
            <th>Failure Reason</th>
            <th>Response Preview</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>`}
    </div>

    <h2 class="section-title">Blocked APIs</h2>
    <div class="results">
      ${summary.blockedResults.length === 0 ? '<div class="empty">No blocked rows. Every row was eligible for execution.</div>' : `
      <table>
        <thead>
          <tr>
            <th>Test</th>
            <th>Status</th>
            <th>Request</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          ${blockedRows}
        </tbody>
      </table>`}
    </div>
  </div>
</body>
</html>`;
}

function renderBlockedRow(result: BlockedApiTestCase): string {
  return `<tr>
    <td>
      <strong>${escapeHtml(result.testCase.name)}</strong>
      <div class="meta">Row ${result.testCase.sourceRowNumber}${result.testCase.tags.length ? ` | Tags: ${escapeHtml(result.testCase.tags.join(', '))}` : ''}</div>
    </td>
    <td><span class="badge fail">Blocked</span></td>
    <td>
      <strong>${escapeHtml(result.testCase.method)}</strong>
      <div class="meta">${escapeHtml(result.testCase.url)}</div>
    </td>
    <td>${escapeHtml(result.reason)}</td>
  </tr>`;
}

function renderResultRow(result: ApiExecutionResult): string {
  const preview = result.responseBody === undefined
    ? 'No response body captured'
    : JSON.stringify(result.responseBody, null, 2);
  const payload = result.testCase.body === null || result.testCase.body === undefined
    ? 'No payload'
    : JSON.stringify(result.testCase.body, null, 2);
  const statusClass = result.passed ? 'pass' : 'fail';
  const businessStatusText = result.businessStatus === undefined
    ? ''
    : ` / Business: ${escapeHtml(String(result.businessStatus))}`;
  const runAtIst = formatIst(result.runAt);

  return `<tr>
    <td>
      <strong>${escapeHtml(result.testCase.name)}</strong>
      <div class="meta">Row ${result.testCase.sourceRowNumber}${result.testCase.tags.length ? ` | Tags: ${escapeHtml(result.testCase.tags.join(', '))}` : ''}${result.runAt ? ` | Run: ${escapeHtml(runAtIst)} IST` : ''}</div>
    </td>
    <td><span class="badge ${statusClass}">${result.passed ? 'Passed' : 'Failed'}</span></td>
    <td>
      <strong>${escapeHtml(result.testCase.method)}</strong>
      <div class="meta">${escapeHtml(result.testCase.url)}</div>
    </td>
    <td><pre>${escapeHtml(payload)}</pre></td>
    <td>${result.httpStatus ?? 'N/A'}${businessStatusText}</td>
    <td>${result.durationMs} ms</td>
    <td>${escapeHtml(result.failureReason ?? '-')}</td>
    <td><pre>${escapeHtml(preview)}</pre></td>
  </tr>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIst(value: string): string {
  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(parsedDate);
}
