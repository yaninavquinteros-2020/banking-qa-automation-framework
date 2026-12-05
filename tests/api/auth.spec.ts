import { test, expect } from '../../src/fixtures';
import { BankApi } from '../../src/api/bank-api';

test.describe('API - Autenticación', () => {
  test('login correcto devuelve un token @smoke', async ({ request, customer }) => {
    const res = await new BankApi(request).login(customer.username, customer.password);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.token).toEqual(expect.any(String));
    expect(body.user).toMatchObject({ username: customer.username });
    expect(body.user).not.toHaveProperty('password'); // nunca exponer credenciales
  });

  test('contraseña incorrecta devuelve 401', async ({ request, customer }) => {
    const res = await new BankApi(request).login(customer.username, 'incorrecta');
    expect(res.status()).toBe(401);
    expect((await res.json()).error.code).toBe('INVALID_CREDENTIALS');
  });

  test('endpoints protegidos rechazan peticiones sin token', async ({ request }) => {
    const res = await new BankApi(request).getAccounts();
    expect(res.status()).toBe(401);
  });

  test('endpoints protegidos rechazan un token inválido', async ({ request }) => {
    const res = await new BankApi(request).useToken('token-falso').getAccounts();
    expect(res.status()).toBe(401);
  });
});
