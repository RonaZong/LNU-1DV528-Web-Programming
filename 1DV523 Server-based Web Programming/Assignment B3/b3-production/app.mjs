import 'dotenv/config';
import app from './src/express.mjs';

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, '127.0.0.1', (error) => {
  if (error) {
    console.error(`Cannot listen on 127.0.0.1:${port}: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Server running at http://127.0.0.1:${server.address().port}`);
});
