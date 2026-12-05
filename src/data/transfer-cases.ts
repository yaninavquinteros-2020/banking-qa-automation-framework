// Casos de validación en formato tabla (data-driven testing).
// Agregar un caso nuevo = agregar una línea, sin escribir otro test.
export const invalidTransferCases = [
  { name: 'importe negativo', amount: -10, status: 400, code: 'INVALID_AMOUNT' },
  { name: 'importe cero', amount: 0, status: 400, code: 'INVALID_AMOUNT' },
  { name: 'más de 2 decimales', amount: 10.555, status: 400, code: 'INVALID_AMOUNT' },
  { name: 'importe como texto', amount: '100', status: 400, code: 'INVALID_AMOUNT' },
  { name: 'saldo insuficiente', amount: 1000.01, status: 422, code: 'INSUFFICIENT_FUNDS' },
] as const;
