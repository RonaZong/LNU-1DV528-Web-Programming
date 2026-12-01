import axios from 'axios';

const gitlab = axios.create({
  baseURL: 'https://gitlab.lnu.se/api/v4',
  timeout: 10000,
  maxRedirects: 0
});

function projectRequest() {
  const { GITLAB_PROJECT_ID: id, GITLAB_API_TOKEN: token } = process.env;
  if (!id || !token) throw new Error('GitLab project ID or token is missing');
  return { path: '/projects/' + encodeURIComponent(id), headers: { Authorization: 'Bearer ' + token } };
}

export async function getIssues() {
  const { path, headers } = projectRequest();
  const issues = [];
  let page = '1';
  while (page) {
    const response = await gitlab.get(path + '/issues', {
      headers,
      params: { per_page: 100, page }
    });
    issues.push(...response.data);
    page = response.headers['x-next-page'];
  }
  return issues;
}

export async function createWebhook(callbackUrl) {
  const { path, headers } = projectRequest();
  const response = await gitlab.post(path + '/hooks', {
    url: callbackUrl,
    issues_events: true,
    token: process.env.WEBHOOK_SECRET,
    enable_ssl_verification: true
  }, { headers });
  return response.data;
}
