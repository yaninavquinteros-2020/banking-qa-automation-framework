// Arranca el banco en modo test con una base limpia. Funciona igual en Windows, Mac y Linux
// (antes era un comando de bash: "rm -f ... && TEST_MODE=true ...", que no anda en Windows).
import { rmSync } from 'node:fs';

process.env.TEST_MODE = 'true';
process.env.ASSISTANT_MODE ??= 'mock'; // la IA real solo si se pide explícitamente
process.env.DB_PATH ??= '.data/test-bank.db';
for (const suffix of ['', '-wal', '-shm']) rmSync(process.env.DB_PATH + suffix, { force: true });

await import('./server.js');
