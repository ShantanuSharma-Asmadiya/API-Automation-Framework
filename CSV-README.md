# Spreadsheet-Driven API Testing

Use a CSV or Excel sheet to define API test cases, execute them in Playwright, and review the results in a simple dashboard.

## Supported Files

- `.csv`
- `.xlsx`
- `.xls`

By default the framework reads `api-tests.csv`.

If you want to use an Excel file, set the data file path before running:

```powershell
$env:API_TEST_DATA_FILE='C:\path\to\api-tests.xlsx'
npm run test:excel
```

## Basic Columns

- `name`: Test case name
- `method`: HTTP method like `GET`, `POST`, `PUT`, `DELETE`
- `url`: Full endpoint URL
- `headers`: JSON object for request headers
- `body`: JSON request body
- `expectedResponse`: JSON subset that must exist in the response

## Status Validation Columns

Preferred columns:

- `expectedHttpStatus`: HTTP status you expect, like `200`
- `expectedBusinessStatus`: App-level response status, like `10000`
- `responseStatusPath`: Dot-path for the business status field, like `status` or `meta.code`

Legacy compatibility:

- `expectedStatus` still works
- If `expectedStatus` is between `100` and `599`, it is treated as HTTP status
- If `expectedStatus` is something like `10000`, it is treated as business status and HTTP defaults to `200`

## Optional Columns

- `enabled`: Set `false` to skip a row
- `tags`: Comma-separated labels

## Example CSV Row

```csv
name,method,url,headers,body,expectedHttpStatus,expectedBusinessStatus,responseStatusPath,expectedResponse
"Login API","POST","https://api.example.com/auth/login","{""Content-Type"": ""application/json""}","{""username"": ""user1"", ""password"": ""pass123""}",200,10000,"status","{""msg"": ""Login successful""}"
```

## Run Commands

Run the default CSV file:

```bash
npm run test:csv
```

Run an Excel file:

```powershell
$env:API_TEST_DATA_FILE='C:\path\to\api-tests.xlsx'
npm run test:excel
```

## Output Files

- Playwright report: `playwright-report/`
- Dashboard HTML: `api-test-results/dashboard/index.html`
- Dashboard JSON: `api-test-results/dashboard/summary.json`
- Raw per-test result files: `api-test-results/raw/`

## Notes

- The runner executes all rows in one batch run.
- Each row records pass/fail, HTTP status, response preview, duration, and failure reason.
- The custom dashboard is easier to review than the default Playwright report when you want a business-friendly summary.
