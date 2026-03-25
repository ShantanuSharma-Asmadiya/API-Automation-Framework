# Playwright API Automation Framework

This project gives QA testers a shared Playwright-based API automation framework that reads test cases from CSV or Excel, executes them in bulk, and generates a dashboard plus PDF report automatically.

## What Testers Get

- Spreadsheet-driven API execution
- Bulk run support
- HTML dashboard report
- JSON summary report
- Styled PDF report
- Auto-opened dashboard after execution

## Prerequisites

- Node.js 18+ installed
- VS Code installed
- Git installed

## Setup For A Tester

1. Clone the repository in VS Code.
2. Open the project folder.
3. Install dependencies:

```bash
npm install
```

4. Copy the environment template if needed:

```powershell
Copy-Item .env.example .env
```

5. Run the suite:

```bash
npm run test:csv
```

## Input Files

- Default test data file: `api-tests.csv`
- Supported formats: `.csv`, `.xlsx`, `.xls`

If a tester wants to use a different Excel file:

```powershell
$env:API_TEST_DATA_FILE='C:\path\to\api-tests.xlsx'
npm run test:excel
```

## Generated Output

- Dashboard HTML: `api-test-results/dashboard/index.html`
- JSON summary: `api-test-results/dashboard/summary.json`
- PDF report: `api-test-results/dashboard/report.pdf`

## Team Usage Notes

- Keep framework code common for the team.
- Keep secrets and tokens local in `.env`.
- Do not commit generated reports.
- Use the same project scripts for consistent reports across machines.

## Common Commands

```bash
npm run test:csv
npm run test:excel
npm run report:api-dashboard
npm run report:api-dashboard:pdf
```

## Recommended Team Workflow

1. Tester pulls latest code.
2. Tester updates their API sheet.
3. Tester runs the suite.
4. Tester reviews dashboard and PDF.
5. Tester shares findings with developers.

## Important QA Principle

This framework is for testing APIs as they are. It should not be used to change API behavior just to make tests pass. If the API fails correctly written assertions, that failure should be reported to the development team.
