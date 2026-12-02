import express from 'express';
import { timingSafeEqual } from 'node:crypto';

export function createWebhookRouter(broadcast) {
  const router = express.Router();

  router.post('/issues', (req, res) => {
    const secret = process.env.WEBHOOK_SECRET;
    const projectId = process.env.GITLAB_PROJECT_ID;
    if (!secret || !projectId) return res.sendStatus(503);

    const supplied = Buffer.from(req.get('X-Gitlab-Token') || '');
    const expected = Buffer.from(secret);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return res.sendStatus(401);
    }

    if (req.get('X-Gitlab-Event') !== 'Issue Hook' || req.body?.object_kind !== 'issue') {
      return res.sendStatus(204);
    }
    if (String(req.body?.project?.id) !== projectId) return res.sendStatus(403);

    const issue = req.body?.object_attributes;
    if (!Number.isInteger(issue?.iid) || issue.iid < 1 ||
        !['open', 'update', 'close', 'reopen'].includes(issue?.action)) {
      return res.sendStatus(400);
    }

    broadcast({ type: 'issues_changed' });
    console.log('Issue webhook accepted');
    res.sendStatus(200);
  });

  return router;
}
