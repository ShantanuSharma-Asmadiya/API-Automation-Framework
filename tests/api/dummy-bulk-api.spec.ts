import { test, expect } from '@playwright/test';

test.describe('Dummy Bulk API Testing (placeholder APIs)', () => {
  test('GET single item from JSONPlaceholder', async ({ request }) => {
    const response = await request.get('https://jsonplaceholder.typicode.com/posts/1');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty('id', 1);
  });

  test('POST new item to JSONPlaceholder', async ({ request }) => {
    const response = await request.post('https://jsonplaceholder.typicode.com/posts', {
      data: {
        title: 'foo',
        body: 'bar',
        userId: 1
      }
    });
    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body).toHaveProperty('id');
  });

  test('PUT update item on JSONPlaceholder', async ({ request }) => {
    const response = await request.put('https://jsonplaceholder.typicode.com/posts/1', {
      data: { id: 1, title: 'foo-updated', body: 'bar', userId: 1 }
    });
    expect(response.status()).toBe(200);
  });

  test('DELETE item on JSONPlaceholder', async ({ request }) => {
    const response = await request.delete('https://jsonplaceholder.typicode.com/posts/1');
    expect([200, 204]).toContain(response.status());
  });
});