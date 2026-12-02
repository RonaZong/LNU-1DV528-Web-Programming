# B3 Production Server with Real-Time Web

This app lists issues from an LNU GitLab project. After a verified GitLab
webhook, it notifies connected browsers over WebSocket to refresh the list.

## Local development (Windows with Git Bash)

Use Node.js 24.x. Open Git Bash in the `b3-production` directory.
On first setup, install the versions recorded in the lockfile:

```bash
npm ci
```

In each new terminal session, set the GitLab project ID and enter a valid personal access token with `read_api` scope and access to the project.
Project `50234` is the course `maintainer/webhook-integration` project containing the Issues displayed by this application. Use your own project ID for another setup.
Run these commands one line at a time, without trailing backslashes:

```bash
export GITLAB_PROJECT_ID='50234'
read -rs -p 'GitLab token: ' GITLAB_API_TOKEN; echo
export GITLAB_API_TOKEN
npm run dev
```

Paste the token at the prompt and press Enter. Input is hidden. You can also copy `.env.example` to `.env` and fill it in locally. Git ignores `.env`. If a real token or webhook secret was committed previously, replace it before deploying.

Open the URL printed by the server, normally `http://127.0.0.1:3000/`, and keep the terminal running. The home page fetches Issues from GitLab and renders them as HTML. Refresh the page to fetch the latest issues. When a webhook is configured, the page also updates over WebSocket.

Press Ctrl+C to stop the server. In the same terminal, `npm run dev` starts it again with the exported variables. After closing the terminal or restarting the computer, repeat the configuration commands above. If you change a token, stop the server and restart it from the terminal containing the new value.

### Using the issue board

Search by title or issue number and filter for open or closed issues. The
board shows the live connection state and the last successful sync. Incoming
updates keep the current search and filter. If a sync fails, the board keeps
the last loaded issues and offers a retry.

### Enable board login

The board account is separate from your GitLab account. Generate a password
hash in Git Bash from the `b3-production` directory. Choose a board password
that is at least 12 characters long.

```bash
read -rs -p 'Board password: ' b3_board_password; echo
printf '%s' "$b3_board_password" | node setup/hash-password.mjs
unset b3_board_password
```

In the ignored `.env` file, set `BOARD_USERNAME` to a username of your choice
and `BOARD_PASSWORD_HASH` to the full output from the hash command. Restart
`npm run dev` and open the homepage. Sign in with the username and the
password you chose. With both variables unset, local development runs without
login. Production requires both variables.

Login protects the page, the issues API, and the WebSocket connection. GitLab
webhook requests use their separate shared secret. Sessions last up to eight
hours and are stored in the single Node process. A process restart requires
signing in again.

### Close or reopen issues

Issue editing is optional. To enable it, set `GITLAB_WRITE_TOKEN` in the
ignored `.env` file and restart the app. Keep `GITLAB_API_TOKEN` as the
separate read-only token. Prefer a [GitLab project access token](https://docs.gitlab.com/user/project/settings/project_access_tokens/)
created on the issue project with the `api` scope and a role allowed to edit
its issues. Leave the write token empty for a read-only board.

After sign-in, choose **Close** or **Reopen** on an issue. The server verifies
the session and request origin before sending the change to the configured
GitLab project. After GitLab confirms the change, connected boards refresh
over WebSocket. Test with a disposable issue and two open board tabs.

### Troubleshooting GitLab access

If the page displays `Could not load GitLab issues. Check the server terminal.`, look for `GitLab issues request failed:` in the terminal.

| Terminal message | Check |
| --- | --- |
| `GitLab project ID or token is missing` | Set and export both variables in the terminal that starts Node. |
| `401` | Check whether the token is valid and has expired. Enter a valid token and restart. |
| `403` | Check the token scope and the account's permission to read the project. |
| `404` | Check the project ID and whether the account can access that project. |
| A timeout or connection error | Check connectivity to `gitlab.lnu.se`. |

## Production deployment

Use a public Ubuntu server. Point a DNS name at it and allow inbound TCP ports
22 (SSH), 80 (HTTP), and 443 (HTTPS). Node listens on loopback only.

### Connect and install prerequisites

For a university VM, get the current hostname, username, and SSH identity
file from the course GitLab Secrets project. Connect to LNU VPN from off campus.
Run the SSH command on your computer, replacing the three placeholders.

```bash
ssh -i ~/.ssh/YOUR_PRIVATE_KEY YOUR_USER@YOUR_SSH_HOST
```

See the [course production server lesson](https://coursepress.lnu.se/courses/web-programming/virtual-host-with-node-server/L09_production-server/)
and the [LNU SSH guide for Cumulus](https://coursepress.lnu.se/manual/cumulus/how-to-connect-to-a-cumulus-server/).
Use the instructions in your Secrets project if your VM is on CSCloud.

After signing in, check which tools are already installed. On Ubuntu, install
Git and Nginx if needed.

```bash
sudo apt update
sudo apt install git nginx
```

Install [Node.js **24.x** and npm](https://nodejs.org/en/download), then
[PM2](https://pm2.keymetrics.io/docs/usage/quick-start/) for the deployment user.
Install [Certbot with the Nginx plugin](https://certbot.eff.org/instructions) for
the server's Ubuntu version. Run the application as the deployment user.

The course materials also cover Docker and HTTP/2. This deployment uses PM2
directly on Ubuntu and needs HTTP/1.1 between Nginx and Node for the WebSocket
upgrade. It serves B3 at the root of its own hostname.

### 1. Install the application

Copy or clone the B3 project onto the server. In the directory containing `app.mjs`, as the deployment user, install the locked production dependencies.

```bash
bash setup/install.sh
```

Create a private configuration file and fill in the project ID, read-only
GitLab API token, a separate webhook secret, and the two board credentials
described above. Generate a fresh webhook
secret locally on the server with `openssl rand -hex 32`. The app and Nginx
template use port 3000. If you change it, update both configurations.

```bash
umask 077
test -e .env || cp .env.example .env
chmod 600 .env
nano .env
```

### 2. Configure Nginx and HTTPS

The app is served at the root of a hostname. Replace `b3.example.org` in
`setup/nginx.conf` and the command below with your actual hostname. Copy the
template to an Nginx include directory using the commands below for Ubuntu.
If an existing virtual host uses the same hostname, update that host instead of
installing a duplicate.

```bash
sudo install -m 644 setup/nginx.conf /etc/nginx/conf.d/b3-production.conf
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx --redirect -d b3.example.org
sudo nginx -t
```

The template routes HTTP requests, including `/webhook/issues`, to the app
and forwards WebSocket upgrades at `/ws`. Certbot configures HTTPS and the
HTTP redirect. Keep the public site's Node process stopped until HTTPS is
configured.

### 3. Run under PM2

Run these commands from the directory containing `app.mjs` as the deployment
user. Run the exact command printed by `pm2 startup` to enable startup after a
reboot.

```bash
NODE_ENV=production pm2 start app.mjs --name b3-production
pm2 startup
pm2 save
```

After changes to the code or `.env`, run `pm2 restart b3-production`. Use
`pm2 logs b3-production` to diagnose startup and webhook issues.

### 4. Set up and verify the GitLab webhook

1. Open the public HTTPS homepage, sign in, and confirm the board shows
   issues and reports a WebSocket connection.
2. In your issue project's **Settings → Webhooks**, set the URL to
   `https://<your-host>/webhook/issues`. Select **Issue events** (called
   **Work item events** on newer GitLab versions) and set **Secret token**
   to the same value as `WEBHOOK_SECRET`. Keep SSL verification enabled.
3. Edit an issue in GitLab. Check the webhook delivery received HTTP 200 and
   the open homepage updated without a manual refresh.
4. Record the verified public URL here for grading.

Production URL: https://cscloud9-108.lnu.se/
