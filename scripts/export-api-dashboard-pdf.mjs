import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const dashboardDir = path.resolve('api-test-results/dashboard');
const summaryPath = path.join(dashboardDir, 'summary.json');
const outputPath = path.join(dashboardDir, 'report.pdf');

if (!fs.existsSync(summaryPath)) {
  console.error(`Summary file not found at ${summaryPath}`);
  process.exit(1);
}

const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8'));
const results = Array.isArray(summary.results) ? summary.results : [];
const blockedResults = Array.isArray(summary.blockedResults) ? summary.blockedResults : [];

const PAGE_MARGIN = 42;
const CONTENT_WIDTH = 511;
const PAGE_BOTTOM = 790;
const COLORS = {
  brand: '#6f7a5f',
  brandSoft: '#dbcea5',
  panel: '#fdfbf6',
  panelAlt: '#f7f2e7',
  border: '#dbcea5',
  text: '#3b352d',
  muted: '#746b5a',
  pass: '#4f7a4a',
  fail: '#a03a13',
  link: '#f5824a',
};

await generatePdfReport();

async function generatePdfReport() {
  const doc = new PDFDocument({
    size: 'A4',
    margin: PAGE_MARGIN,
    bufferPages: true,
    info: {
      Title: 'API Automation Report',
      Author: 'Codex API Automation',
      Subject: 'Bulk API Automation Execution Summary',
    },
  });

  const writeStream = fs.createWriteStream(outputPath);
  const completion = new Promise((resolve, reject) => {
    writeStream.on('finish', resolve);
    writeStream.on('error', reject);
    doc.on('error', reject);
  });

  doc.pipe(writeStream);

  drawCoverPage(doc, summary);
  drawSummaryPage(doc, summary);
  drawExecutionMatrix(doc, results);
  drawBlockedMatrix(doc, blockedResults);
  drawAppendix(doc, results);

  doc.end();
  await completion;

  console.log(`API PDF report generated at ${outputPath}`);
}

function drawCoverPage(pdf, summaryData) {
  pdf.rect(0, 0, pdf.page.width, pdf.page.height).fill('#fbf8f0');

  pdf
    .roundedRect(PAGE_MARGIN, 46, CONTENT_WIDTH, 78, 16)
    .fill(COLORS.brand);

  pdf
    .fillColor('#fdfbf6')
    .font('Helvetica-Bold')
    .fontSize(24)
    .text('API Automation Report', PAGE_MARGIN + 22, 68);

  pdf
    .fillColor('#ece7d1')
    .font('Helvetica')
    .fontSize(10)
    .text('Professional execution summary for QA review and developer handoff', PAGE_MARGIN + 22, 96);

  pdf
    .roundedRect(PAGE_MARGIN, 156, CONTENT_WIDTH, 120, 14)
    .fillAndStroke(COLORS.panel, COLORS.border);

  drawKeyValue(pdf, 'Source File', summaryData.sourceFile, 62, 178, 120, 320);
  drawKeyValue(pdf, 'Generated At', `${formatIst(summaryData.generatedAt)} IST`, 62, 206, 120, 320);
  drawKeyValue(pdf, 'Total APIs', String(summaryData.totalRows ?? summaryData.total), 62, 234, 120, 120);
  drawKeyValue(pdf, 'Enabled APIs', String(summaryData.enabled ?? summaryData.total), 250, 234, 120, 120);
  drawKeyValue(pdf, 'Blocked APIs', String(summaryData.blocked ?? 0), 404, 234, 90, 60);

  const totalApiCount = summaryData.totalRows ?? summaryData.total;
  const passRate = totalApiCount
    ? Math.round((summaryData.passed / totalApiCount) * 100)
    : 0;

  pdf
    .roundedRect(404, 174, 108, 84, 12)
    .fillAndStroke('#f3eedf', COLORS.border);

  pdf
    .fillColor(COLORS.muted)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text('PASS RATE', 420, 190, { width: 76, align: 'center' });

  pdf
    .fillColor(COLORS.pass)
    .font('Helvetica-Bold')
    .fontSize(28)
    .text(`${passRate}%`, 420, 210, { width: 76, align: 'center' });

  pdf
    .roundedRect(PAGE_MARGIN, 308, CONTENT_WIDTH, 110, 14)
    .fillAndStroke(COLORS.panel, COLORS.border);

  pdf
    .fillColor(COLORS.text)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text('Included In This Report', 62, 328);

  const bullets = [
    'Executive summary with total APIs, enabled APIs, blocked APIs, and execution metadata',
    'Compact execution matrix with direct links to detailed evidence pages',
    'Blocked row matrix with reasons whenever rows are skipped from execution',
    'Appendix pages for request headers, payload, response body, and failure notes',
  ];

  bullets.forEach((line, index) => {
    pdf
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(9)
      .text(`- ${line}`, 64, 350 + (index * 18), { width: 454 });
  });
}

function drawSummaryPage(pdf, summaryData) {
  pdf.addPage();
  drawSectionTitle(pdf, 'Executive Summary', 'High-level suite metrics and reporting metadata');

  const cards = [
    { label: 'Total APIs', value: summaryData.totalRows ?? summaryData.total, color: COLORS.text, fill: '#f7f1e7' },
    { label: 'Enabled', value: summaryData.enabled ?? summaryData.total, color: COLORS.brand, fill: '#f1f5ed' },
    { label: 'Blocked', value: summaryData.blocked ?? 0, color: COLORS.fail, fill: '#f9f1eb' },
    { label: 'Passed', value: summaryData.passed, color: COLORS.pass, fill: '#edf8f1' },
    { label: 'Failed', value: summaryData.failed, color: COLORS.fail, fill: '#fff1ef' },
  ];

  cards.forEach((card, index) => {
    const x = PAGE_MARGIN + ((index % 3) * 168);
    const y = 108 + (Math.floor(index / 3) * 86);
    pdf
      .roundedRect(x, y, 154, 68, 12)
      .fillAndStroke(card.fill, COLORS.border);

    pdf
      .fillColor(COLORS.muted)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(card.label.toUpperCase(), x + 12, y + 14, { width: 130 });

    pdf
      .fillColor(card.color)
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(String(card.value), x + 12, y + 34, { width: 130 });
  });

  drawInfoTable(pdf, 292, [
    ['Report Generated', `${formatIst(summaryData.generatedAt)} IST`],
    ['Source Data', summaryData.sourceFile],
    ['Execution Scope', `${summaryData.enabled ?? summaryData.total} enabled of ${summaryData.totalRows ?? summaryData.total} total APIs`],
    ['Delivery Artifacts', 'Dashboard HTML, JSON summary, downloadable PDF'],
    ['Navigation', 'Use the View Details links in the matrix to jump to evidence pages'],
  ]);
}

function drawExecutionMatrix(pdf, resultsData) {
  pdf.addPage();
  drawSectionTitle(pdf, 'Execution Matrix', 'Compact, submission-ready summary of the run');

  const columns = [
    { label: '#', width: 24 },
    { label: 'Test Case', width: 182 },
    { label: 'Method', width: 42 },
    { label: 'Status', width: 46 },
    { label: 'HTTP', width: 36 },
    { label: 'Time', width: 44 },
    { label: 'Payload', width: 55 },
    { label: 'Details', width: 58 },
  ];

  let y = 104;
  drawMatrixHeader(pdf, y, columns);
  y += 24;

  resultsData.forEach((result, index) => {
    const rowHeight = 40;

    if (y + rowHeight > PAGE_BOTTOM) {
      pdf.addPage();
      drawSectionTitle(pdf, 'Execution Matrix', 'Continued');
      y = 104;
      drawMatrixHeader(pdf, y, columns);
      y += 24;
    }

    const fillColor = index % 2 === 0 ? COLORS.panel : COLORS.panelAlt;
    pdf
      .rect(PAGE_MARGIN, y, CONTENT_WIDTH, rowHeight)
      .fillAndStroke(fillColor, COLORS.border);

    let x = PAGE_MARGIN + 8;
    drawMatrixCell(pdf, x, y + 8, columns[0].width, String(index + 1), { bold: true });
    x += columns[0].width;
    drawMatrixCell(pdf, x, y + 8, columns[1].width, truncate(result.testCase.name, 52), { bold: true });
    x += columns[1].width;
    drawMatrixCell(pdf, x, y + 8, columns[2].width, result.testCase.method, { bold: true, color: COLORS.brand });
    x += columns[2].width;
    drawMatrixCell(pdf, x, y + 8, columns[3].width, result.passed ? 'Passed' : 'Failed', {
      bold: true,
      color: result.passed ? COLORS.pass : COLORS.fail,
    });
    x += columns[3].width;
    drawMatrixCell(pdf, x, y + 8, columns[4].width, String(result.httpStatus ?? 'N/A'));
    x += columns[4].width;
    drawMatrixCell(pdf, x, y + 8, columns[5].width, `${result.durationMs} ms`);
    x += columns[5].width;
    drawMatrixCell(pdf, x, y + 8, columns[6].width, result.testCase.body == null ? 'None' : 'Included');
    x += columns[6].width;

    pdf
      .fillColor(COLORS.link)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text('View Details', x, y + 12, { width: columns[7].width, underline: true });
    pdf.goTo(x, y + 12, columns[7].width, 10, getDetailAnchorName(index));

    y += rowHeight;
  });
}

function drawAppendix(pdf, resultsData) {
  resultsData.forEach((result, index) => {
    pdf.addPage();
    pdf.addNamedDestination(getDetailAnchorName(index));

    drawSectionTitle(pdf, `Evidence Page ${index + 1}`, result.testCase.name);

    drawInfoTable(pdf, 104, [
      ['Method', result.testCase.method],
      ['URL', result.testCase.url],
      ['Status', result.passed ? 'Passed' : 'Failed'],
      ['HTTP Status', String(result.httpStatus ?? 'N/A')],
      ['Execution Time', `${result.durationMs} ms`],
      ['Run Time', `${formatIst(result.runAt)} IST`],
    ]);

    let y = 280;
    y = drawEvidenceSection(pdf, y, 'Request Headers', stringifyValue(result.testCase.headers, 500));
    y = drawEvidenceSection(pdf, y, 'Request Payload', stringifyValue(result.testCase.body, 900));
    y = drawEvidenceSection(pdf, y, 'Response Preview / Body', stringifyValue(result.responseBody, 1200));
    drawEvidenceSection(pdf, y, 'Failure Reason / Notes', stringifyValue(result.failureReason || 'No failure recorded', 500));
  });
}

function drawBlockedMatrix(pdf, blockedData) {
  if (!blockedData.length) {
    return;
  }

  pdf.addPage();
  drawSectionTitle(pdf, 'Blocked Rows', 'Rows present in the sheet but not executed in this run');

  const columns = [
    { label: '#', width: 24 },
    { label: 'Test Case', width: 170 },
    { label: 'Method', width: 46 },
    { label: 'Status', width: 52 },
    { label: 'Reason', width: 211 },
  ];

  let y = 104;
  drawMatrixHeader(pdf, y, columns);
  y += 24;

  blockedData.forEach((result, index) => {
    const rowHeight = 52;

    if (y + rowHeight > PAGE_BOTTOM) {
      pdf.addPage();
      drawSectionTitle(pdf, 'Blocked Rows', 'Continued');
      y = 104;
      drawMatrixHeader(pdf, y, columns);
      y += 24;
    }

    const fillColor = index % 2 === 0 ? COLORS.panel : COLORS.panelAlt;
    pdf
      .rect(PAGE_MARGIN, y, CONTENT_WIDTH, rowHeight)
      .fillAndStroke(fillColor, COLORS.border);

    let x = PAGE_MARGIN + 8;
    drawMatrixCell(pdf, x, y + 8, columns[0].width, String(index + 1), { bold: true });
    x += columns[0].width;
    drawMatrixCell(pdf, x, y + 8, columns[1].width, truncate(result.testCase.name, 48), { bold: true });
    x += columns[1].width;
    drawMatrixCell(pdf, x, y + 8, columns[2].width, result.testCase.method, { bold: true, color: COLORS.brand });
    x += columns[2].width;
    drawMatrixCell(pdf, x, y + 8, columns[3].width, 'Blocked', { bold: true, color: COLORS.fail });
    x += columns[3].width;
    drawMatrixCell(pdf, x, y + 8, columns[4].width, truncate(result.reason, 150));

    y += rowHeight;
  });
}

function drawSectionTitle(pdf, title, subtitle) {
  pdf
    .roundedRect(PAGE_MARGIN, 42, CONTENT_WIDTH, 30, 12)
    .fill(COLORS.brand);

  pdf
    .fillColor('#fff7ed')
    .font('Helvetica-Bold')
    .fontSize(16)
    .text(title, PAGE_MARGIN + 16, 51);

  pdf
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(10)
    .text(subtitle, PAGE_MARGIN, 82);
}

function drawKeyValue(pdf, label, value, x, y, labelWidth, valueWidth) {
  pdf
    .fillColor(COLORS.muted)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text(label.toUpperCase(), x, y, { width: labelWidth });

  pdf
    .fillColor(COLORS.text)
    .font('Helvetica')
    .fontSize(10)
    .text(value, x + labelWidth, y, { width: valueWidth });
}

function drawInfoTable(pdf, startY, rows) {
  let y = startY;

  rows.forEach((row, index) => {
    const fill = index % 2 === 0 ? COLORS.panel : COLORS.panelAlt;
    pdf
      .rect(PAGE_MARGIN, y, CONTENT_WIDTH, 28)
      .fillAndStroke(fill, COLORS.border);

    pdf
      .fillColor(COLORS.muted)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(row[0], PAGE_MARGIN + 12, y + 9, { width: 120 });

    pdf
      .fillColor(COLORS.text)
      .font('Helvetica')
      .fontSize(9)
      .text(row[1], PAGE_MARGIN + 138, y + 9, { width: 360 });

    y += 28;
  });
}

function drawMatrixHeader(pdf, y, columns) {
  pdf
    .rect(PAGE_MARGIN, y, CONTENT_WIDTH, 24)
    .fill(COLORS.brandSoft);

  let x = PAGE_MARGIN + 8;
  columns.forEach((column) => {
    pdf
      .fillColor(COLORS.muted)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(column.label.toUpperCase(), x, y + 8, { width: column.width - 2 });
    x += column.width;
  });
}

function drawMatrixCell(pdf, x, y, width, text, options = {}) {
  pdf
    .fillColor(options.color || COLORS.text)
    .font(options.bold ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(8.5)
    .text(text, x, y, { width: width - 4 });
}

function drawEvidenceSection(pdf, startY, label, content) {
  const normalized = normalizeBlockContent(content);
  const boxWidth = CONTENT_WIDTH;
  const textWidth = boxWidth - 24;
  const lineHeight = 11;
  const paddingTop = 10;
  const paddingBottom = 10;
  const headerGap = 18;

  let y = startY;
  let remaining = normalized;
  let isContinuation = false;

  while (remaining.length > 0) {
    if (y + 70 > PAGE_BOTTOM) {
      pdf.addPage();
      y = 42;
    }

    const title = isContinuation ? `${label} (continued)` : label;
    pdf
      .fillColor(COLORS.brand)
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(title, PAGE_MARGIN, y);

    const boxY = y + headerGap;
    const availableHeight = PAGE_BOTTOM - boxY;
    const maxLines = Math.max(3, Math.floor((availableHeight - paddingTop - paddingBottom) / lineHeight));
    const fitted = fitTextChunk(pdf, remaining, textWidth, maxLines, lineHeight);
    const boxHeight = (fitted.lines * lineHeight) + paddingTop + paddingBottom;

    pdf
      .roundedRect(PAGE_MARGIN, boxY, boxWidth, boxHeight, 10)
      .fillAndStroke(COLORS.panel, COLORS.border);

    pdf
      .fillColor(COLORS.text)
      .font('Courier')
      .fontSize(8)
      .text(fitted.chunk, PAGE_MARGIN + 12, boxY + paddingTop, {
        width: textWidth,
        lineGap: 0,
      });

    remaining = fitted.rest;
    y = boxY + boxHeight + 18;
    isContinuation = true;
  }

  return y;
}

function fitTextChunk(pdf, value, width, maxLines, lineHeight) {
  let low = 1;
  let high = value.length;
  let best = value;
  let bestHeight = pdf.heightOfString(value, { width, lineGap: 0 });

  if (Math.ceil(bestHeight / lineHeight) <= maxLines) {
    return {
      chunk: value,
      rest: '',
      lines: Math.max(1, Math.ceil(bestHeight / lineHeight)),
    };
  }

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = safeSlice(value, mid);
    const candidateHeight = pdf.heightOfString(candidate, { width, lineGap: 0 });
    const lines = Math.ceil(candidateHeight / lineHeight);

    if (lines <= maxLines) {
      best = candidate;
      bestHeight = candidateHeight;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const splitIndex = best.length;
  return {
    chunk: best,
    rest: value.slice(splitIndex).trimStart(),
    lines: Math.max(1, Math.ceil(bestHeight / lineHeight)),
  };
}

function safeSlice(value, targetLength) {
  if (targetLength >= value.length) {
    return value;
  }

  const slice = value.slice(0, targetLength);
  const lastBreak = Math.max(slice.lastIndexOf('\n'), slice.lastIndexOf(' '));
  if (lastBreak > targetLength * 0.7) {
    return slice.slice(0, lastBreak);
  }

  return slice;
}

function normalizeBlockContent(value) {
  if (!value || value.trim() === '') {
    return 'None';
  }

  return value;
}

function stringifyValue(value, maxLength = 2000) {
  if (value === null || value === undefined) {
    return 'None';
  }

  const serialized = typeof value === 'string'
    ? value
    : JSON.stringify(value, null, 2);

  if (serialized.length <= maxLength) {
    return serialized;
  }

  return `${serialized.slice(0, maxLength)}\n\n[Output truncated for PDF readability. Full data remains available in dashboard HTML and summary.json.]`;
}

function truncate(value, maxLength) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 3)}...` : value;
}

function getDetailAnchorName(index) {
  return `detail-${index + 1}`;
}

function formatIst(value) {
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
