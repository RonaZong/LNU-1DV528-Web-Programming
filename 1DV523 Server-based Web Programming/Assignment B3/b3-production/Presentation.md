# B3 presentation script and recording steps

Target length is about **6 minutes 15 seconds**. Keep your face visible in a
small camera overlay throughout the recording. The English paragraphs below
are the spoken script. Use the screen directions as cues and leave a brief
pause after each live change so the viewer can see the result.

## Before recording

1. Pick a disposable Issue in `webhook-integration`. Start with it open.
   The examples use Issue `#1` in project `50234`.
2. Open one GitLab tab with that Issue, two browser tabs with the same B3
   board, and your editor with `src/routes/webhooks.js`, `src/express.mjs`,
   `src/utils/auth.js`, and `public/client.js` ready to show.
3. If the public deployment has been verified, use its HTTPS URL for the
   whole demo. If it is still pending, use localhost and describe the
   manually triggered webhook as a simulation.
4. For the local recording, start B3 from its project folder with
   `WEBHOOK_SECRET='b03-local-test-only' npm run dev`. Keep your configured
   board credentials and GitLab tokens in the local environment, and prepare
   the example curl command below in a second Git Bash window.
5. Test the microphone, screen capture, and camera overlay. Keep `.env`,
   token settings, your password manager, and SSH private keys outside the
   capture. Check that the demonstration account can sign in and edit the Issue.

## 0:00–0:35 — Introduction

**On screen** Show the B3 sign-in page with the camera overlay visible.

> Hi, I'm Rona. This is my B3 assignment, a real-time issue board for an LNU
> GitLab project. The board reads Issues from GitLab, displays them in the
> browser, and keeps the list up to date over WebSocket. I also added search
> and status filters, sign-in for the board, and controls for closing and
> reopening Issues. I'll demonstrate the workflow and then show the code
> behind it.

## 0:35–1:20 — Sign in and browse issues

**On screen** Sign in, search for `#1`, switch between Open and Closed, and
reset the filters. Leave the Issue visible.

> The sign-in page protects the board. Once I sign in, the server fetches the
> Issue list through the GitLab REST API and renders the initial HTML. Here is
> my demonstration Issue. I can find it by its title or number and filter the
> list by status. When a live update arrives, the board keeps these filters.
> The connection indicator and the last sync time show whether the browser is
> connected and when it last received a fresh list.

## 1:20–2:10 — Change an Issue from the board

**On screen** Open or show the second board tab. In the first tab, click
**Close**. Show the changed status in the second tab without refreshing it,
then verify the Issue is closed in GitLab. Leave it closed for the next demo.

> I have the board open in two tabs. I'll close this Issue in the first tab.
> The browser asks my Node server to make the change, and the server calls
> GitLab using a separate write token. GitLab has now saved the closed state.
> The second tab also shows Closed without a manual refresh. The same board
> action lets me reopen the Issue when needed. The GitLab credentials stay on
> the server throughout the workflow.

## 2:10–3:20 — Update the board from GitLab

**On screen** Reopen the Issue directly in GitLab. Keep the board open and
leave it alone while testing delivery.

**If recording locally**, show that the board still says Closed, then run the
prepared command in the second terminal. Show `HTTP 200` and the change to
Open on the board without a reload.

```bash
curl --silent --show-error \
  --request POST \
  --header 'Content-Type: application/json' \
  --header 'X-Gitlab-Event: Issue Hook' \
  --header 'X-Gitlab-Token: b03-local-test-only' \
  --data '{"object_kind":"issue","project":{"id":50234},"object_attributes":{"iid":1,"action":"reopen"}}' \
  --write-out '\nHTTP %{http_code}\n' \
  http://127.0.0.1:3000/webhook/issues
```

> This time I reopen the Issue in GitLab itself. My board is running on
> localhost for this demonstration, so I use curl to simulate the HTTP
> notification that GitLab would send to a public server. After that request
> succeeds, the board changes to Open without me refreshing it. The webhook
> tells Node that something changed. Node sends a WebSocket notification to
> the browser, and the browser requests the latest Issue list.

**If recording on the verified public deployment**, skip curl. Show the
automatic update and the successful delivery in GitLab’s webhook history,
keeping settings and tokens out of view. Replace the spoken paragraph with:

> This time I reopen the Issue in GitLab itself. GitLab posts a webhook to the
> public HTTPS endpoint. The board moves from Closed to Open without a manual
> refresh. The successful delivery in GitLab confirms that this update came
> through the registered webhook. Node receives that event, signals the
> browser over WebSocket, and the browser requests the current Issue list.

## 3:20–4:35 — Code and security

**On screen** Show the webhook checks in `src/routes/webhooks.js`, the Issue
update route in `src/express.mjs`, and the session or origin checks in
`src/utils/auth.js`. Finish with the WebSocket listener and refresh logic in
`public/client.js`.

> This is the webhook handler. It checks the shared secret, the event type,
> and the configured project before it broadcasts a notification. In the
> update route, I check the session, verify the request origin, and accept
> only the close and reopen actions. The login password is stored as a salted
> hash, and the application keeps the GitLab tokens in environment variables.
> One decision I like is sending a small message over WebSocket and asking the
> browser to fetch the current list. It keeps GitLab as the source of truth
> and lets the browser use the same search and filter logic after every update.

## 4:35–5:45 — Deployment setup and verification status

**On screen** Show the production section of `README.md` and open
`setup/nginx.conf`. Point out the loopback upstream and the `/ws` route.

> Node listens only on the server's loopback interface. Nginx receives the
> public requests and forwards them to Node, including the WebSocket upgrade
> at this route. The setup uses Certbot for HTTPS and PM2 to run the app in
> production mode. In development I run npm run dev and test on localhost.
> Production mode requires board login and uses secure session cookies.

**If deployment is pending**, finish this segment with:

> My assigned school server is currently timing out over SSH. The features
> you saw work locally, including the simulated webhook. The public deployment
> and delivery from GitLab to its HTTPS endpoint are still pending.

**If deployment is verified**, show the live HTTPS URL and finish instead with:

> The public board is running at the HTTPS URL shown here and documented in
> the README. I verified the registered GitLab webhook by changing an Issue in
> GitLab and watching this page update.

## 5:45–6:15 — Reflection

**On screen** Return to the board. Leave the camera visible.

> My main takeaway was learning where each part of the real-time flow belongs.
> The GitLab API provides the current state, the webhook reports changes to
> Node, and the WebSocket notifies the browser. One improvement I would make is
> persisting sessions so users can stay signed in across a server restart.
> Thanks for watching.

## After recording

- Check the final recording is **5–7 minutes** and the camera and audio are clear.
- Upload the video with a share setting that lets the examiner watch it.
- Put the video URL in `REPORT.md` and in the submission Issue in the LNU
  GitLab `b3-production` repository. Keep the production status accurate in both.
