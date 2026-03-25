import { test, expect } from '@playwright/test';
import { ApiUtils } from '../../utils/ApiUtils';

test.describe('API Tests', () => {
  let apiUtils: ApiUtils;

  test.beforeEach(async ({ request }) => {
    apiUtils = new ApiUtils(request);
  });

  test('GET /todos - should return todos', async () => {
    const data = await apiUtils.getJson('https://jsonplaceholder.typicode.com/todos/1');

    expect(data).toHaveProperty('id', 1);
    expect(data).toHaveProperty('title');
    expect(data.completed).toBe(false);
  });

  test('POST /todos - should create a new todo', async () => {
    const newTodo = {
      title: 'Test Todo',
      userId: 1,
      completed: false
    };

    const data = await apiUtils.postJson('https://jsonplaceholder.typicode.com/todos', newTodo);

    expect(data).toHaveProperty('id');
    expect(data.title).toBe(newTodo.title);
    expect(data.userId).toBe(newTodo.userId);
    expect(data.completed).toBe(newTodo.completed);
  });

  test('PUT /todos/1 - should update a todo', async () => {
    const updatedTodo = {
      id: 1,
      title: 'Updated Todo',
      userId: 1,
      completed: true
    };

    const data = await apiUtils.putJson('https://jsonplaceholder.typicode.com/todos/1', updatedTodo);

    expect(data.title).toBe(updatedTodo.title);
    expect(data.completed).toBe(updatedTodo.completed);
  });

  test('DELETE /todos/1 - should delete a todo', async () => {
    await apiUtils.delete('https://jsonplaceholder.typicode.com/todos/1');
  });
});