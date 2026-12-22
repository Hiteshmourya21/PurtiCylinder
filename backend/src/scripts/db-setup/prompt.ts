import { createInterface, Interface } from 'node:readline';
import { Writable } from 'node:stream';

export interface Prompt {
  ask(question: string): Promise<string>;
  /** Nothing typed or pasted is shown on the screen. */
  askSecret(question: string): Promise<string>;
  confirm(question: string): Promise<boolean>;
  close(): void;
}

export function createPrompt(): Prompt {
  let muted = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const terminal = Boolean(process.stdin.isTTY);
  const lines: Interface = createInterface({ input: process.stdin, output, terminal });
  const answers = lines[Symbol.asyncIterator]();

  const next = async (): Promise<string> => {
    const { value, done } = await answers.next();
    if (done) throw new Error('No answer given.');
    return String(value).trim();
  };
  const ask = (question: string) => {
    lines.setPrompt(question);
    lines.prompt();
    return next();
  };

  return {
    ask,
    async askSecret(question) {
      process.stdout.write(question);
      muted = true;
      try {
        return await next();
      } finally {
        muted = false;
        process.stdout.write('\n');
      }
    },
    async confirm(question) {
      for (;;) {
        const answer = (await ask(`${question} (yes/no): `)).toLowerCase();
        if (['y', 'yes'].includes(answer)) return true;
        if (['n', 'no', ''].includes(answer)) return false;
      }
    },
    close: () => lines.close(),
  };
}
