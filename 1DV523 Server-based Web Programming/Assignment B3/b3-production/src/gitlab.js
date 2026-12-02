import axios from 'axios';

const gitlab = axios.create({
  baseURL: 'https://gitlab.lnu.se/api/v4',
  timeout: 10000,
  maxRedirects: 0
});

function projectRequest(token = process.env.GITLAB_API_TOKEN) {
  const { GITLAB_PROJECT_ID: id } = process.env;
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

export async function changeIssueState(iid, action) {
  const token = process.env.GITLAB_WRITE_TOKEN;
  if (!token) throw new Error('GitLab write token is missing');
  const { path, headers } = projectRequest(token);
  return gitlab.put(path + '/issues/' + iid, undefined, { headers, params: { state_event: action } });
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
