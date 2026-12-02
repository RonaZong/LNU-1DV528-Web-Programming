import { text } from 'node:stream/consumers';
import { hashBoardPassword } from '../src/utils/auth.js';

try {
  console.log(await hashBoardPassword(await text(process.stdin)));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
