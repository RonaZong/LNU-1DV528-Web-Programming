## Application Architecture and MVC

I organized the application into Express routes, controllers, Mongoose models, and EJS views. The MVC structure and the way I handle CRUD forms follow patterns demonstrated in the course’s Express examples. When a user creates a snippet, the route sends the request to the controller after the authentication and CSRF checks pass. The controller then validates the title and code, uses the `Snippet` model to save the record, and redirects to the list. While restoring the earlier version, I found that some of the view names used by the controllers did not match the locations of the EJS templates. Separating request handling, data access, and rendering made it easier to trace and fix that problem.

## Working with Persistent Data

Restarting the server helped me see the difference between stored application data and temporary session data. The accounts and snippets were still in MongoDB after the restart, but I had to log in again because sessions were stored in memory. I used separate `User` and `Snippet` models, with each snippet storing the user ID of its author. That reference serves a similar purpose to a foreign key in a relational database. When I display the list, Mongoose’s `populate()` lets me retrieve the author’s username without storing a copy of it in every snippet.

## What Worked Well and What I Would Improve

I am most satisfied with how the application handles snippet ownership. I tested it with two accounts by trying to edit and delete one account’s snippet while logged in as the other account. Both requests returned `403` even when I sent a valid CSRF token for the second account. I also added optional tags and combined tag and author filters, which make it easier to find a specific snippet. If I continued developing the application, I would add persistent session storage so that users could stay logged in when the server restarts.

## TIL for This Course Part

I learned that being logged in, having a valid CSRF token, and owning a snippet are three separate checks. One example that helped me understand this was an edit form left open while I logged in again. A successful login creates a new session, so a form loaded before login can still hold a token from the previous session. Reloading the form gives it a token for the current session, but the server still checks who owns the snippet before saving any changes. Testing with two accounts helped me understand why permission checks belong on the server, alongside the controls shown in the browser.