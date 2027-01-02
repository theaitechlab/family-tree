# Project rules: Family Tree

These rules apply to every change. Add each new rule once, here.

## Purpose

A site where anyone can sign in with Gmail and create a family tree, without asking the website owner. Keep it bare bones and modular.

## Roles

| Role | Signs in | Can do | Cannot do |
|---|---|---|---|
| Website owner | Gmail | Change the default limits and any tree's limits, suspend a tree | Create trees, edit other people's trees from the app |
| Tree owner | Gmail | Add, edit and delete people, change settings, manage admins and the link, delete the tree | Go over the limits |
| Tree admin | Gmail | Add, edit and delete people, within a daily limit | Delete the tree, change settings, manage admins or the link |
| Viewer | No | View, browse and search with a view-only link | Change anything |
| Suggester | No | View, and send changes for approval with a suggest-changes link | Change the tree directly, delete or relink people |

## Limits

The website owner can change every limit without changing code, as a default, for one tree (people, admin additions, admin deletions) or for one account (trees).

The website owner goes straight to the website owner page after sign-in and creates no trees.

| Limit | Start value |
|---|---|
| Trees per account | 1 |
| People per tree (spouses count) | 100 |
| Additions per admin per day | 20 |
| Deletions per admin per day | 5 |

A tree owner can set lower daily admin limits for their own tree, in "Admins", never higher than the website owner's. An empty box means the website owner's limit.

The Worker enforces all limits. The page only shows them.

## Settings

- Tree owner: a "Settings" button with tree name, home person, "Allow adding parents" (on by default), share link, admins, download tree, upload tree and delete tree.
- Website owner: a separate page for limits and suspending trees.
- To raise a limit, a tree owner uses "Contact us". Do not publish a personal phone number.

## Main menu

- Under the “Menu” title, a signed-in person sees “Signed in as”, their name and email.
- The last item in the ⋮ menu is “Sign in” for viewers and suggesters, and “Sign out” for the owner and admins. A viewer or suggester who is already signed in sees “My trees” instead.
- After “Sign in” on a shared tree, the person returns to that tree. Its owner and admins get their usual rights.
- On “My trees”, tapping a tree opens it. Its ⋮ menu has “Set as main tree” and, for shared trees, “Remove from my list”, which asks first.
- With no trees, “My trees” shows “Create your own tree” and “Open a shared tree”, each with a short explanation. Otherwise they are behind “+ Add a tree”. A text box appears only after a choice is tapped. The first is hidden at the tree limit, which counts own trees only.
- A shared link is saved to the account when it is opened or pasted, and can be removed. The Worker checks it every time.
- The home page opens the main tree if one is set, otherwise the tree used last, otherwise “My trees”.

## Save as an app

- A signed-in owner or admin who opens a view-only or suggest-changes link goes to the tree with their own rights. A guest link stays view-only.
- The saved app reopens the link it was saved from. It stops working if that link expires, is replaced or is turned off.
- The button is hidden inside the saved app, and in Chrome and Edge once the app is saved.

## How are we related?

- In the ⋮ menu for everyone who can see the tree. Plain English words only.
- A shared answer uses the view-only link.

## Suspended trees

- A suspended tree can't be viewed or changed by its owner, admins or anyone with the link.
- Nothing is deleted. Restoring brings back access, including the share link if it has not expired.
- A suspended tree still counts towards its owner's limit of trees.

## Share links

- A tree can have two links at once: one view-only and one to suggest changes. The owner makes each one separately. No sign-in for either.
- Expiry, for each link: 7 days, 30 days (default), 1 year or never.
- The owner can extend each link, turn it off or make a new one.
- The Worker checks the link on every request. An expired link shows: "This link no longer works. Ask the person who sent it for a new one."
- "Share" opens the device's own share menu at once, with only the view-only link. Where a browser has no share menu, it copies the link.

## Guest link

- One per tree, view only, for someone who only wants a look. It works for 1, 7 (default) or 30 days, and always expires.
- The owner and admins make, share, replace or turn off it, from “Guest link” in the ⋮ menu. It does not affect the other links.
- A guest gets no Share buttons, can't send suggestions and can't save the tree to “My trees”.

## Terms and privacy

- At first sign-in, a tick box (not ticked) asks the person to agree to the Terms of Use. The age rule (18 or over) is inside the terms, not in the tick box label. It is shown once. The website owner is not asked.
- The Worker refuses signed-in requests until they agree, and saves the version and date. People using a link without signing in are not asked.
- The terms, Privacy Notice and legal notice are in `terms.html`, linked from the welcome page.
- When the text changes, update the version and date in `terms.html` and `TERMS` in `worker/agree.js`.
- The Service stays free and non-commercial. Check registration and legal notice duties before changing that.

## Display

- Chinar is the default theme and is marked “(default)”. “Theme” in the ⋮ menu: Chinar, Dal Lake, Saffron, Dark or Same as phone, saved on the device.
- The tree and person page look and behave as in the existing family tree app, using its stylesheet.
- Phone first. Only the family tree box may scroll sideways.
- Parents, brothers and sisters, spouses and children appear only in the tree, each tappable.
- Each tree has a home person, chosen by the owner.

## Suggestions

- Anyone with a working link can send a short suggestion. It changes nothing by itself.
- The owner and admins read them and remove them. At most 50 wait per tree.

## Suggested changes

- Only with a suggest-changes link. The sender enters their name.
- The same “+ Family member” and “Edit details” forms as admins, with “Send for approval”.
- Additions and edits only. No deleting or relinking.
- Nothing in the tree changes until the owner or an admin approves it. They see old and new values side by side, then approve or reject.
- At most 50 wait per tree, and 10 a day from one device.
- An empty year leaves the stored year unchanged.
- On approval, all the usual rules and limits apply. An approved addition counts towards that admin's daily limit.
- Warn before approving if the person was changed or deleted in the meantime, or if a person with the same name was already added.
- Uploading a tree clears waiting changes.
- `SUGGEST_LINKS` in `js/config.js` shows or hides the suggest-changes link in Settings.

## People

- People may start with themselves and add parents, unless the owner turns this off.
- When adding a parent, ask which brothers and sisters share that parent.
- Removing a link must not cut anyone off from the rest of the tree.
- Year of birth is optional.

## Privacy

- A tree is shown only to its owner, its admins and people with a working link.
- Years of birth and death are shown only to the tree's owner and admins. The Worker must not send them to viewers.
- Never commit family data, photos, tokens or secrets to the repository.
- The owner can download or delete their tree.
- Only the owner can upload a file to replace everyone in the tree. A clear warning is shown and the owner types the tree name to confirm. The share links, admins and settings stay. The people limit applies.
- Deleting a tree removes its people, share links, waiting changes, admins and daily counts. The owner types the tree name to confirm. A suspended tree can't be deleted.

## Code

- One job per file. Keep sign-in, trees, people, links and limits separate.
- Every database row for a tree carries that tree's ID. Every request checks the role for that tree.
- New browser storage key names, not shared with any other app.

## Not included

Quiz, member codes and Kashmiri words. Photos may come later.

## Process

- One change per chat. Run all tests after every code change.
- Test that no one can read or change a tree they have no right to.
- Update `CONTEXT.md` and `CHANGELOG.md`. The website owner commits and pushes.
- Whenever files are created or edited for GitHub, give a commit message: a short summary line and a description of what changed and why.
- Plain, short sentences. Sentence case. Buttons say what they do.
