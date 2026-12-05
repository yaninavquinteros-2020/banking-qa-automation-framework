// Validation cases as a table (data-driven testing).
// Adding a case = adding one line, no new test code.
export const invalidTransferCases = [
  { name: 'a negative amount', amount: -10, status: 400, code: 'INVALID_AMOUNT' },
  { name: 'a zero amount', amount: 0, status: 400, code: 'INVALID_AMOUNT' },
  { name: 'more than 2 decimal places', amount: 10.555, status: 400, code: 'INVALID_AMOUNT' },
  { name: 'the amount as a string', amount: '100', status: 400, code: 'INVALID_AMOUNT' },
  { name: 'insufficient funds', amount: 1000.01, status: 422, code: 'INSUFFICIENT_FUNDS' },
] as const;
