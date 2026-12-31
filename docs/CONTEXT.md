# Project context

Current state and open items only. Rules are in `PROJECT_RULES.md`.

## Current state (30 December 2026)

Stages 1 to 3 deployed and working: 651 people imported. Stage 4 part 1 (adding people) deployed and tested. Stage 4 part 2 (editing, deleting and linking) deployed and tested. Stage 5 (“My trees” page and access tests) is working. Stage 6 part 1 (share link) is built, not yet checked on the live site; it needs the `links` table from `worker/schema.sql`. Part 2 (admins) is built, not yet checked on the live site; it needs the `admins` and `usage` tables and two new limits from `worker/schema.sql`. Stage 7 part 1 (website owner page, `owner.html`) is built, not yet checked on the live site; it needs the `suspended` table from `worker/schema.sql`. Stage 7 part 2 ("Contact us") is built, not yet checked on the live site; the address is `CONTACT_EMAIL` in `js/config.js`. Stage 8 (tree settings, download and delete) is built, not yet checked on the live site; it needs no new tables. Daily limits reset at midnight UTC. The “+ Family member” button is built, not yet checked on the live site; it changes the page files only, not the Worker. “Upload tree” is built, not yet checked on the live site; the Worker must be deployed too. No new tables. Lower daily admin limits per tree are built, not yet checked on the live site; they need two new columns in `trees` and the Worker deployed. The existing family tree app and repository stay as they are.

“Sign out” in the tree page menu is built, not yet checked on the live site; it changes the page files only, not the Worker.

Suggest-changes links (sending and review screen) are built and switched on, not yet checked on the live site. Before deploying the Worker, run the two lines for `edit_links` and `changes` in `worker/schema.sql` in D1.

“Copy link” last in “Share”, and “Sign in” in the ⋮ menu for viewers, are built, not yet checked on the live site; they change the page files only, not the Worker.

“Save as an app” is built, not yet checked on the live site or on real phones; it changes the page files and adds `icons/`, not the Worker.

The two tabs in the share box are built, not yet checked on the live site; they change the page files only, not the Worker.

“How are we related?” is built, not yet checked on the live site; it changes the page files only, not the Worker.

The admin-style forms for suggest-changes links are built, not yet checked on the live site; the Worker must be deployed too. No new tables.

Shared trees on the account, the two first choices and the main tree are built, not yet checked on the live site. Before deploying, run the `shared` and `prefs` lines of `worker/schema.sql` in D1.

The guest link is built, not yet checked on the live site. Run the `guest_links` line of `worker/schema.sql` in D1, then deploy the Worker.

The Terms of Use tick box and `terms.html` are built, not yet checked on the live site. Run the `agreements` line of `worker/schema.sql` in D1 before deploying the Worker.

The iPhone scrolling fix for the menu and other windows is built, not yet checked on an iPhone; it changes `css/style.css` and `css/welcome.css`, not the Worker.

The “Signed in as” line in the ⋮ menu is built, not yet checked on the live site; it changes the page files only, not the Worker.

Birth details are built, not yet checked live. An existing database needs, before the Worker is deployed: ALTER TABLE trees ADD COLUMN horoscope INTEGER NOT NULL DEFAULT 0;

## Stages

1. Plan and documents (done).
2. Repository, Worker, database and Gmail sign-in (done). Deploys from GitHub; dashboard only.
3. Create one tree, import a data file and view it (done).
4. Editing, including "Allow adding parents". An empty tree can be started from scratch: add yourself first, without importing a file.
5. "My trees" page and access tests.
6. Share link and admins.
7. Website owner page (part 1, built) and "Contact us" (part 2, built).
8. Tree settings, download and delete (built).

## Testing

- The first test tree imports the existing data file with "Allow adding parents" off. Raise its people limit first if it has more than 100 people.

## Open items

- Per-tree daily limits are built, not yet checked on the live site. Columns `adds_max` and `deletes_max` are added in D1. The Worker still needs deploying.
- A wrong link can't be removed on its own yet. Removing links, divorce and adoption can't be edited.
- Confirm the proposed values in `PROJECT_RULES.md`: admin daily limits, link expiry default, who sees years.
- Before public launch: move off GitHub Pages after checking the new host's terms.
- Moving to new GitHub, Google and Cloudflare accounts. The Worker and database are now named `family-tree`. After the site is live: publish Google sign-in, using `terms.html#privacy` as the privacy page.
- “Link someone already in the tree” is removed from the page only. The button to add a child is “Add offspring”.
