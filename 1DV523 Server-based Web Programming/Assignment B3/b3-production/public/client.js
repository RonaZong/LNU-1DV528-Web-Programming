const connectionStatus = document.getElementById('connection-status');
const updateStatus = document.getElementById('update-status');
const retryButton = document.getElementById('retry-update');
const filters = document.getElementById('issue-filters');
const search = document.getElementById('issue-search');
const state = document.getElementById('issue-state');
const clearButton = document.getElementById('clear-filters');
const list = document.getElementById('issues-list');
const rowTemplate = document.getElementById('issue-row-template');
const count = document.getElementById('issue-count');
const empty = document.getElementById('issues-empty');
const issueFeedback = document.getElementById('issue-feedback');
const pendingIssueActions = new Set();
let refreshing = false;
let refreshPending = false;

function applyFilters() {
  const query = search.value.trim().toLowerCase();
  const selectedState = state.value;
  const rows = [...list.children];
  let visible = 0;

  for (const row of rows) {
    const title = row.querySelector('.issue-title').textContent.toLowerCase();
    const matchesSearch = title.includes(query) || ('#' + row.dataset.iid).includes(query);
    const matchesState = selectedState === 'all' || selectedState === row.dataset.state;
    row.hidden = !matchesSearch || !matchesState;
    if (!row.hidden) visible++;
  }

  const isFiltered = query !== '' || selectedState !== 'all';
  clearButton.disabled = !isFiltered;
  count.textContent = isFiltered
    ? 'Showing ' + visible + ' of ' + rows.length + ' issues'
    : rows.length + (rows.length === 1 ? ' issue' : ' issues');
  list.hidden = visible === 0;
  empty.hidden = visible > 0;
  if (!empty.hidden) {
    empty.textContent = rows.length ? 'No issues match your filters.' : 'No issues yet.';
  }
}

function configureIssueAction(row) {
  const button = row.querySelector('.issue-action');
  if (!button) return;
  const { iid, state } = row.dataset;
  const label = state === 'closed' ? 'Reopen' : 'Close';
  button.hidden = state !== 'opened' && state !== 'closed';
  button.textContent = label;
  button.setAttribute('aria-label', label + ' issue #' + iid);
  button.setAttribute('aria-disabled', String(pendingIssueActions.has(iid)));
}

function renderIssues(issues) {
  const focusedIid = document.activeElement?.closest('.issue-action')?.closest('.issue')?.dataset.iid;
  const rows = document.createDocumentFragment();
  const stateLabels = { opened: 'Open', closed: 'Closed' };
  let previouslyFocused;

  for (const issue of issues) {
    const row = rowTemplate.content.firstElementChild.cloneNode(true);
    row.dataset.iid = issue.iid;
    row.dataset.state = issue.state;
    row.querySelector('.issue-number').textContent = '#' + issue.iid;
    row.querySelector('.issue-title').textContent = issue.title;
    row.querySelector('.issue-state').textContent = stateLabels[issue.state] ?? issue.state;
    configureIssueAction(row);
    if (row.dataset.iid === focusedIid) previouslyFocused = row;
    rows.append(row);
  }

  list.replaceChildren(rows);
  applyFilters();
  if (previouslyFocused && !previouslyFocused.hidden) {
    previouslyFocused.querySelector('.issue-action')?.focus({ preventScroll: true });
  }
}

function showIssueFeedback(message, isError = false) {
  issueFeedback.hidden = false;
  issueFeedback.dataset.error = String(isError);
  issueFeedback.textContent = message;
}

async function changeState(row) {
  const { iid, state } = row.dataset;
  if (pendingIssueActions.has(iid) || !['opened', 'closed'].includes(state)) return;

  const action = state === 'closed' ? 'reopen' : 'close';
  pendingIssueActions.add(iid);
  configureIssueAction(row);
  showIssueFeedback('Updating issue #' + iid + '…');

  try {
    const response = await fetch('/api/issues/' + encodeURIComponent(iid) + '/state', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action })
    });
    if (response.status === 401) {
      window.location.assign('/login');
      return;
    }
    if (!response.ok) {
      const { error } = await response.json().catch(() => ({}));
      throw new Error(error || 'GitLab did not confirm the update. Check the issue status before retrying.');
    }

    showIssueFeedback('Issue #' + iid + (action === 'close' ? ' closed.' : ' reopened.'));
    refreshIssues();
  } catch (error) {
    showIssueFeedback('Issue #' + iid + ': ' + error.message, true);
  } finally {
    pendingIssueActions.delete(iid);
    const currentRow = [...list.children].find((item) => item.dataset.iid === iid);
    if (currentRow) configureIssueAction(currentRow);
  }
}

async function refreshIssues() {
  refreshPending = true;
  if (refreshing) return;
  refreshing = true;

  try {
    while (refreshPending) {
      refreshPending = false;
      try {
        const response = await fetch('/api/issues', { cache: 'no-store' });
        if (response.status === 401) {
          window.location.assign('/login');
          return;
        }
        if (!response.ok) throw new Error('Could not load issues');
        renderIssues(await response.json());
        updateStatus.textContent = 'Last synced at ' + new Date().toLocaleTimeString();
        retryButton.hidden = true;
      } catch {
        updateStatus.textContent = 'Sync failed. Showing the last loaded issues.';
        retryButton.hidden = false;
      }
    }
  } finally {
    refreshing = false;
  }
}

function showConnection(mode, label) {
  connectionStatus.dataset.mode = mode;
  connectionStatus.textContent = label;
}

function connect() {
  const url = new URL('/ws', window.location.href);
  url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(url);

  socket.addEventListener('open', () => {
    showConnection('live', 'Live updates on');
    refreshIssues();
  });

  socket.addEventListener('message', (event) => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    if (message?.type === 'issues_changed') refreshIssues();
  });

  socket.addEventListener('close', (event) => {
    if (event.code === 1008) {
      window.location.assign('/login');
      return;
    }
    showConnection('offline', 'Live updates paused · Reconnecting…');
    window.setTimeout(connect, 2000);
  });
}

search.addEventListener('input', applyFilters);
state.addEventListener('change', applyFilters);
clearButton.addEventListener('click', () => {
  search.value = '';
  state.value = 'all';
  applyFilters();
  search.focus();
});
retryButton.addEventListener('click', refreshIssues);
list.addEventListener('click', (event) => {
  const button = event.target.closest('.issue-action');
  if (button) changeState(button.closest('.issue'));
});

filters.hidden = false;
applyFilters();
connect();
