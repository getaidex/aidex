import { createInterface } from 'node:readline';
import { parseConfirmation } from './confirm.js';

/**
 * Everything runCli needs from the outside world, isolated behind one
 * interface so tests can inject a fake instead of touching a real
 * terminal, process.exit, or process.cwd().
 */
export interface CliIO {
  readonly cwd: () => string;
  readonly write: (text: string) => void;
  readonly confirm: (message: string) => Promise<boolean>;
  readonly exit: (code: number) => void;
}

export function createNodeIO(): CliIO {
  return {
    cwd: () => process.cwd(),
    write: (text) => {
      process.stdout.write(text);
    },
    exit: (code) => {
      process.exit(code);
    },
    confirm: (message) =>
      !process.stdin.isTTY || !process.stdout.isTTY ? Promise.resolve(false) : new Promise<boolean>((resolve) => {
        const rl = createInterface({ input: process.stdin, output: process.stdout });
        let settled = false;
        const finish = (value: boolean) => {
          if (settled) return;
          settled = true;
          rl.close();
          resolve(value);
        };
        // Ctrl+C must resolve to "no" (the same default as an empty
        // answer), never leave the prompt hanging or throw.
        rl.on('close', () => finish(false));
        rl.on('SIGINT', () => finish(false));
        rl.question(message, (answer) => finish(parseConfirmation(answer)));
      }),
  };
}
