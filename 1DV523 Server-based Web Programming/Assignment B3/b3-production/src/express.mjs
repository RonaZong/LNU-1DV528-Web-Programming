import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { getIssues } from './gitlab.js';
import { createWebhookRouter } from './routes/webhooks.js';

const app = express();
app.use(helmet());
app.use(express.static(fileURLToPath(new URL('../public/', import.meta.url))));
app.use(express.json());
app.set('views', fileURLToPath(new URL('./templates/', import.meta.url)));
app.set('view engine', 'ejs');
app.use('/webhook', createWebhookRouter((message) => app.locals.broadcast(message)));

app.get('/api/issues', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const issues = await getIssues();
    res.json(issues.map(({ iid, title, state }) => ({ iid, title, state })));
  } catch (error) {
    console.error('GitLab issues request failed:', error.response?.status ?? error.message);
    res.status(502).json({ error: 'Could not load GitLab issues' });
  }
});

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
