const status = document.getElementById('connection-status');
const list = document.getElementById('issues-list');
const empty = document.getElementById('issues-empty');
const updateStatus = document.getElementById('update-status');
let refreshing = false;
let refreshPending = false;

async function refreshIssues() {
  refreshPending = true;
  if (refreshing) return;
  refreshing = true;
  try {
    while (refreshPending) {
      refreshPending = false;
      const response = await fetch('/api/issues', { cache: 'no-store' });
      if (!response.ok) throw new Error('Could not load issues');
      const issues = await response.json();
      const items = issues.map((issue) => {
        const item = document.createElement('li');
        item.textContent = '#' + issue.iid + ' ' + issue.title + ' (' + issue.state + ')';
        return item;
      });
      list.replaceChildren(...items);
      empty.hidden = issues.length > 0;
      updateStatus.textContent = 'Issues updated at ' + new Date().toLocaleTimeString();
    }
  } catch {
    updateStatus.textContent = 'Could not refresh issues. Reload the page to retry.';
  } finally {
    refreshing = false;
  }
}

function connect() {
  const url = new URL('/ws', window.location.href);
  url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url);

  socket.addEventListener('open', () => {
    status.textContent = 'WebSocket connected';
    refreshIssues();
  });

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.type === 'issues_changed') refreshIssues();
  });

  socket.addEventListener('error', () => {
    status.textContent = 'WebSocket connection error';
  });

  socket.addEventListener('close', () => {
    status.textContent = 'WebSocket disconnected. Reconnecting…';
    window.setTimeout(connect, 2000);
  });
}

connect();
