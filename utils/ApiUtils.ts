import { APIRequestContext, expect } from '@playwright/test';

export class ApiUtils {
  readonly request: APIRequestContext;

  constructor(request: APIRequestContext) {
    this.request = request;
  }

  async get(endpoint: string, expectedStatus = 200) {
    const response = await this.request.get(endpoint);
    expect(response.status()).toBe(expectedStatus);
    return response;
  }

  async post(endpoint: string, data: any, expectedStatus = 201) {
    const response = await this.request.post(endpoint, { data });
    expect(response.status()).toBe(expectedStatus);
    return response;
  }

  async put(endpoint: string, data: any, expectedStatus = 200) {
    const response = await this.request.put(endpoint, { data });
    expect(response.status()).toBe(expectedStatus);
    return response;
  }

  async delete(endpoint: string, expectedStatus = 200) {
    const response = await this.request.delete(endpoint);
    expect(response.status()).toBe(expectedStatus);
    return response;
  }

  async getJson(endpoint: string, expectedStatus = 200) {
    const response = await this.get(endpoint, expectedStatus);
    return response.json();
  }

  async postJson(endpoint: string, data: any, expectedStatus = 201) {
    const response = await this.post(endpoint, data, expectedStatus);
    return response.json();
  }

  async putJson(endpoint: string, data: any, expectedStatus = 200) {
    const response = await this.put(endpoint, data, expectedStatus);
    return response.json();
  }
}