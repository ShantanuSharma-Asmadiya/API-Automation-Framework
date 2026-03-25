import { test, expect } from '@playwright/test';

test.describe('Chained API Flow (Authenticated)', () => {
  const baseURL = process.env.API_BASE_URL || 'https://shopxopdevapi.asmadiya.net/shopxop/api';
  let accessToken = '';
  let refreshToken = '';

  test('User Login should return token', async ({ request }) => {
    const response = await request.post(`${baseURL}/users/login`, {
      data: {
        email: 'pratikdayma45@gmail.com',
        password: 'pratikdayma455@gmail.com',
        firebase_token: ''
      }
    });
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.status).toBe('10000');
    expect(body.details).toBeTruthy();
    expect(body.details.token).toBeTruthy();
    accessToken = body.details.token;
    refreshToken = body.details.refresh_token || ''; // if available from backend
  });

  test('Get User Info requires token', async ({ request }) => {
    test.skip(!accessToken, 'Login token not available');

    const response = await request.post(`${baseURL}/users/userinfo`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      data: {}
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.data).toBeTruthy();
    expect(body.data.user).toBeTruthy();
    expect(body.data.user.email).toBe('adityamagar192000@gmail.com');
  });

  test('Refresh Token should return new token', async ({ request }) => {
    test.skip(!refreshToken, 'Refresh token not available');

    const response = await request.post(`${baseURL}/users/refreshtoken`, {
      data: { refresh_token: refreshToken }
    });
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body.token).toBeTruthy();
  });

  test('Logout should succeed', async ({ request }) => {
    test.skip(!accessToken, 'Login token not available');

    const response = await request.post(`${baseURL}/logout`, {
      data: {
        api_access_token: accessToken
      }
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.statusCode === '10000' || body.status === '10000').toBeTruthy();
  });
});