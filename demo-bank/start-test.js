// Starts the bank in test mode with a clean database. Cross-platform (Windows, macOS, Linux).
import { rmSync } from 'node:fs';

process.env.TEST_MODE = 'true';
process.env.ASSISTANT_MODE ??= 'mock'; // the real model runs only when explicitly requested
process.env.DB_PATH ??= '.data/test-bank.db';
for (const suffix of ['', '-wal', '-shm']) rmSync(process.env.DB_PATH + suffix, { force: true });

await import('./server.js');
