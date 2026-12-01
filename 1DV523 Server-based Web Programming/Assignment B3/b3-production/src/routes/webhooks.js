import express from 'express';

// Mount this router behind webhook authentication when the endpoint is enabled.
export function createWebhookRouter(broadcast) {
  const router = express.Router();
  const types = new Map([
    ['open', 'issue_opened'], ['update', 'issue_updated'],
    ['close', 'issue_closed'], ['reopen', 'issue_reopened']
  ]);

  router.post('/issues', (req, res) => {
    const issue = req.body?.object_attributes;
    const type = types.get(issue?.action);
    if (req.body?.object_kind === 'issue' && type) {
      broadcast({ type, issue });
    }
    res.sendStatus(200);
  });
  return router;
}
