# B3 assignment report

## 1. Presentation video

My presentation video is available at [insert video URL after recording].

## 2. Application and deployment security

I used a timing-safe comparison for the webhook secret and checked the event type and project ID before sending a notification. The same login session protects the board, the issues API, and the WebSocket connection, and editing an Issue also requires a request from the board's own origin.

I store the board password as a salted scrypt hash and keep the GitLab tokens and webhook secret in the ignored `.env` file. The production configuration keeps Node on the loopback interface and marks session cookies as secure so browsers send them over HTTPS.

## 3. Nginx, PM2, TLS, and environment variables

Nginx forwards requests from the public site to Node, including GitLab's webhook requests and the browser's WebSocket handshake. The deployment instructions use Certbot to obtain the TLS certificate that lets both GitLab and the browser connect over HTTPS.

PM2 runs `app.mjs` and can restart it if the process fails. I use environment variables to configure the project ID, tokens, webhook secret, and board account without editing the application code.

## 4. Local development and production

For local development I use `npm run dev`, open the board on localhost, and send a test webhook with `curl`. The production setup uses a public hostname, Nginx with HTTPS, and sets `NODE_ENV=production` when launching the app with PM2 so that signing in is mandatory.

SSH to the assigned school server currently times out, so my verification covers the local app and simulated webhook delivery, with public deployment and live delivery from GitLab still pending.

## 5. Dependencies and maintenance

Express handles the routes, EJS renders the initial list, and Axios sends requests to GitLab. I use `ws` to notify open tabs, Helmet to set browser security headers, and dotenv to read the environment file.

I use `npm ci` to install the locked versions and `npm test` for linting, and I would review dependency advisories with `npm audit --omit=dev` before deploying.

## 6. Optional features for browsing and editing Issues

I added search by title or issue number and kept the selected search and status filter when the list refreshes. The board shows the live connection and the last successful sync, and lets the user retry a failed refresh.

I added password-based sign-in so the board and WebSocket can share the same access check. The Close and Reopen buttons write the change to GitLab with a separate token, then Node tells the other open tabs to refresh.

## 7. Results and improvements

I am most satisfied that a change made from the board is saved in GitLab and then appears in another open tab. Testing with `curl` helped me check the webhook flow locally while the school server was unavailable.

I would improve the sign-in experience by keeping sessions valid across a Node restart.

## 8. TIL for this course part

- The GitLab REST API provides the current Issue list when the page first loads.
- A webhook tells the Node server that an Issue changed, and a WebSocket notification tells the browser when to fetch the latest list.
- Testing with two open tabs showed me how to check that an update reaches a second browser view without reloading it.

## 9. Overall TIL for this course

- Separating browser code, server routes, and external API calls makes a web application easier to follow and debug.
- The interface should reflect the current application state, whether it shows an open window in A3 or a filtered Issue list in B3.
- Testing more than one window or tab can reveal problems with shared state and live updates.
- Clear setup instructions and a lockfile make it easier to return to an older project when the surrounding tools have changed.
