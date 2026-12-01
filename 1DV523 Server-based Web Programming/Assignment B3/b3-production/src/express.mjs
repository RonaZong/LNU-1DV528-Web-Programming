import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { getIssues } from './gitlab.js';

const app = express();
app.use(helmet());
app.use(express.json());
app.set('views', fileURLToPath(new URL('./templates/', import.meta.url)));
app.set('view engine', 'ejs');

app.get('/', async (_req, res) => {
  let issues;
  try {
    issues = await getIssues();
  } catch (error) {
    console.error('GitLab issues request failed:', error.response?.status ?? error.message);
    return res.status(502).type('text').send('Could not load GitLab issues. Check the server terminal.');
  }
  res.render('issues', { issues });
});

export default app;
