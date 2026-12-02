import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import { getIssues, changeIssueState } from './gitlab.js';
import { createWebhookRouter } from './routes/webhooks.js';
import { createBoardAuth } from './utils/auth.js';

const app = express();
export const boardAuth = createBoardAuth(process.env);
const canEditIssues = boardAuth.enabled && Boolean(process.env.GITLAB_WRITE_TOKEN);
app.set('trust proxy', 'loopback');
// Keep the Origin on same-origin form posts so login and logout can verify it.
app.use(helmet({ referrerPolicy: { policy: 'same-origin' } }));
app.use(express.static(fileURLToPath(new URL('../public/', import.meta.url))));
app.use(express.json());
app.set('views', fileURLToPath(new URL('./templates/', import.meta.url)));
app.set('view engine', 'ejs');
app.use('/webhook', createWebhookRouter((message) => app.locals.broadcast(message)));
app.get('/login', boardAuth.showLogin);
app.post('/login', express.urlencoded({ extended: false, limit: '4kb' }), boardAuth.signIn);
app.post('/logout', boardAuth.signOut);
app.use(boardAuth.requireLogin);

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

app.patch('/api/issues/:iid/state', async (req, res) => {
  if (!canEditIssues || !boardAuth.isSameOrigin(req)) {
    return res.status(403).json({ error: 'Issue editing is unavailable for this request.' });
  }
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Send the issue action as JSON.' });
  }

  const iid = Number(req.params.iid);
  const action = req.body?.action;
  if (!/^\d+$/.test(req.params.iid) || !Number.isSafeInteger(iid) || iid < 1 ||
      !['close', 'reopen'].includes(action)) {
    return res.status(400).json({ error: 'Enter a valid issue number and choose close or reopen.' });
  }

  try {
    await changeIssueState(iid, action);
  } catch (error) {
    const status = error.response?.status;
    console.error('GitLab issue update failed:', status ?? error.message);
    if (status === 404) return res.status(404).json({ error: 'GitLab could not find or allow access to this issue.' });
    if (status === 401 || status === 403) {
      return res.status(502).json({ error: 'GitLab rejected the write credentials. Check the token and project permissions.' });
    }
    return res.status(502).json({ error: 'Could not change the issue in GitLab. Refresh to check its current state before retrying.' });
  }

  app.locals.broadcast({ type: 'issues_changed' });
  return res.sendStatus(204);
});

app.get('/', async (_req, res) => {
  let issues;
  try {
    issues = await getIssues();
  } catch (error) {
    console.error('GitLab issues request failed:', error.response?.status ?? error.message);
    return res.status(502).type('text').send('Could not load GitLab issues. Check the server terminal.');
  }
  res.render('issues', { issues, authEnabled: boardAuth.enabled, canEditIssues });
});

export default app;
