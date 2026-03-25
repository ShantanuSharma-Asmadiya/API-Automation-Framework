import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { loadApiTestCases, type ApiTestCase } from '../../utils/ApiTestDataLoader';
import {
  writeApiDashboard,
  type ApiExecutionResult,
} from '../../utils/ApiDashboardReporter';

function objectSubset(expected: any, actual: any): boolean {
  if (expected === actual) return true;
  if (typeof expected !== "object" || expected === null) return expected === actual;
  if (typeof actual !== "object" || actual === null) return false;

  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || expected.length > actual.length) return false;
    return expected.every((v, idx) => objectSubset(v, actual[idx]));
  }

  return Object.entries(expected).every(([key, value]) => {
    if (!(key in actual)) return false;
    return objectSubset(value, actual[key]);
  });
}

test.describe('CSV-Driven API Tests', () => {
  const dataFilePath = process.env.API_TEST_DATA_FILE
    ? path.resolve(process.env.API_TEST_DATA_FILE)
    : path.join(__dirname, '../../api-tests.csv');
  const testCases = loadApiTestCases(dataFilePath);
  const rawResultsDirectory = path.join(__dirname, '../../api-test-results/raw');

  for (const testCase of testCases) {
    test(testCase.name, async ({ request }) => {
      const startedAt = Date.now();
      let responseBody: unknown;
      let httpStatus: number | undefined;
      let businessStatus: string | number | undefined;

      try {
        const requestOptions: {
          method: string;
          headers: Record<string, string>;
          data?: unknown;
        } = {
          method: testCase.method,
          headers: testCase.headers,
        };

        if (testCase.body !== null && testCase.body !== undefined) {
          requestOptions.data = testCase.body;
        }

        const response = await request.fetch(testCase.url, requestOptions);

        httpStatus = response.status();
        responseBody = tryParseJson(await response.text());
        businessStatus = normalizeBusinessStatus(getNestedValue(responseBody, testCase.responseStatusPath));

        expect(httpStatus).toBe(testCase.expectedHttpStatus);

        if (testCase.expectedBusinessStatus !== undefined) {
          expect(businessStatus).toBe(testCase.expectedBusinessStatus);
        }

        if (testCase.expectedResponse) {
          expect(objectSubset(testCase.expectedResponse, responseBody)).toBe(true);
        }

        persistExecutionResult(rawResultsDirectory, {
          testCase,
          passed: true,
          httpStatus,
          durationMs: Date.now() - startedAt,
          responseBody,
          businessStatus,
          runAt: new Date().toISOString(),
        });
      } catch (error) {
        persistExecutionResult(rawResultsDirectory, {
          testCase,
          passed: false,
          httpStatus,
          durationMs: Date.now() - startedAt,
          failureReason: formatFailureReason(error),
          responseBody,
          businessStatus,
          runAt: new Date().toISOString(),
        });

        throw error;
      }
    });
  }

  test.afterAll(async () => {
    const executionResults = readExecutionResults(rawResultsDirectory, testCases);

    writeApiDashboard({
      generatedAt: new Date().toISOString(),
      sourceFile: path.basename(dataFilePath),
      total: executionResults.length,
      passed: executionResults.filter((result) => result.passed).length,
      failed: executionResults.filter((result) => !result.passed).length,
      results: executionResults.sort((left, right) => left.testCase.name.localeCompare(right.testCase.name)),
    }, path.join(__dirname, '../../api-test-results/dashboard'));
  });
});

function getNestedValue(source: unknown, pathExpression: string | undefined): unknown {
  if (!pathExpression) {
    return undefined;
  }

  return pathExpression
    .split('.')
    .reduce<unknown>((currentValue, key) => {
      if (currentValue === null || currentValue === undefined || typeof currentValue !== 'object') {
        return undefined;
      }

      return (currentValue as Record<string, unknown>)[key];
    }, source);
}

function tryParseJson(value: string): unknown {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function normalizeBusinessStatus(value: unknown): string | number | undefined {
  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }

  return undefined;
}

function formatFailureReason(error: unknown): string {
  if (error instanceof Error) {
    return stripAnsiCodes(error.message);
  }

  return stripAnsiCodes(String(error));
}

function stripAnsiCodes(value: string): string {
  return value.replace(/\u001b\[[0-9;]*m/g, '');
}

function persistExecutionResult(outputDirectory: string, result: ApiExecutionResult): void {
  fs.mkdirSync(outputDirectory, { recursive: true });
  fs.writeFileSync(
    path.join(outputDirectory, `${slugify(result.testCase.name)}.json`),
    JSON.stringify(result, null, 2),
    'utf-8',
  );
}

function readExecutionResults(outputDirectory: string, testCases: ApiTestCase[]): ApiExecutionResult[] {
  if (!fs.existsSync(outputDirectory)) {
    return [];
  }

  return testCases
    .map((testCase) => {
      const resultPath = path.join(outputDirectory, `${slugify(testCase.name)}.json`);
      if (!fs.existsSync(resultPath)) {
        return undefined;
      }

      return JSON.parse(fs.readFileSync(resultPath, 'utf-8')) as ApiExecutionResult;
    })
    .filter((result): result is ApiExecutionResult => Boolean(result));
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
