/**
 * Prints a bcrypt hash for ADMIN_PASSWORD_HASH (used once by `npm run db:seed-admin`) so the plain admin password never has to sit in .env.
 * Usage:  npm run hash-password            (prompts; input is hidden)
 *         npm run hash-password -- <pw>    (visible in shell history, avoid on shared machines)
 */
const bcrypt = require('bcryptjs');

function readHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin;
    let value = '';
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    stdin.on('data', function onData(chunk) {
      for (const c of chunk) {
        if (c === '\r' || c === '\n' || c === '\u0004') {
          if (stdin.isTTY) stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          return resolve(value);
        }
        if (c === '\u0003') process.exit(1);
        if (c === '\u007f' || c === '\b') value = value.slice(0, -1);
        else value += c;
      }
    });
  });
}

(async () => {
  const password = process.argv[2] ?? (await readHidden('Admin password: '));
  if (password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }
  // Single quotes keep the $ characters of the hash literal in .env files.
  console.log(`ADMIN_PASSWORD_HASH='${bcrypt.hashSync(password, 12)}'`);
})();
