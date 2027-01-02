# Changelog

## Unreleased

- Dark theme. “Theme” in the ⋮ menu: Chinar (default), Dal Lake, Saffron, Dark or Same as phone.
- “My trees”: tree cards are cream, so they stand out from the background.
- Welcome page: the Terms and Privacy Notice lines are in smaller, quieter text.
- The owner and admins get their full menu when a tree opens from a share link, such as from a saved app.
- Swiping in an open window no longer scrolls the page behind it.
- Menu: the signed-in line is ready before the menu opens, to stop the menu sometimes not scrolling on iPhone.
- Owner and editors can save day and month of birth, and untick “Show year of birth”. A tree setting adds time and place of birth for horoscopes.
- The edit form no longer splits a saved name: the whole name is in First name, and Family name is empty until you fill it in.
- The ⋮ menu shows “Signed in as”, with your name and email, under its title.
- Adding or editing a person asks for First name and Family name. The tree and search show names as before.

- iPhone: the ⋮ menu and other windows scroll, and the page behind them stays still.
- First sign-in asks you to accept the Terms of Use. New page with the terms, Privacy Notice and legal notice.
- “Guest link” in the ⋮ menu: a view-only link that always expires, with no Share button for the guest.
- Signing in from a shared link brings you back to the tree. “My trees” lists shared trees under “Shared with you”, saved to the account.
- First sign-in shows two choices: create your own tree, or open a shared one.
- “My trees”: tap a tree to open it, use ⋮ for its options, and “+ Add a tree” for more.
- Set a main tree. Signing in opens it, or the tree used last.
- The owner and admins see a dot on ⋮ and in the menu for unread messages and for changes waiting for approval.
- Suggest changes: “Your name” is no longer in the form. It is asked at the first send, saved on the device, and shown as “Sending as …” with “Change”.
- “Changes to approve”: labels such as “Bio” no longer break in the middle of the word.
- Cousins of different generations are now named in full, such as “the first cousin of Y’s father, Z”, in place of “one generation apart”.
- “How are we related?” numbers each person in the chain by generation. The number goes up towards parents and down towards children.
- “Chinar Family Tree” is now “Family Tree”. The website owner page heading and tab title are now “Chinar Family Tree site owner”.
- With a suggest-changes link, “+ Family member” and “Edit details” replace “Suggest a change”. They work like the admin forms, without “Delete”, and everything waits for approval.
- “Find myself” and “Recently added people” show each name on top, with relatives below.

- The ⋮ menu is grouped under “Explore”, “From your family” and “Manage”. “Suggestions” is now “Messages” and “Review changes” is now “Changes to approve”.
- “How are we related?” in the ⋮ menu: pick two people to see how they are related, the chain between them, and share the answer.
- A shared link shows a picture with the chinar leaf and “My Family”.
- “Share” opens the device’s share menu straight away. The box with WhatsApp, email, Facebook, copy link and the privacy warning is gone.
- The ⋮ menu buttons are plain white, in place of the alternating peach and yellow.

- The home page heading is now “Family Tree”. The Google button is centred and shows “Sign in with Google”.
- The share box has two tabs, “View only” and “Suggest changes”, each with a line saying who it is for. A link that never expires now shows “Never expires”, so extending it does not shorten it.
- “Save as an app” in the ⋮ menu and on the home page and “My trees”. It adds the tree to the phone or desktop. iPhone, iPad and Safari show the steps.
- “Copy link” is now the last option in “Share”.
- Viewers have “Sign in” as the last item in the ⋮ menu.
- “Share on WhatsApp” is now “Share”: any app on the phone, copy link, WhatsApp, email or Facebook, with a privacy warning.
- Suggest-changes links, part 2: “Review changes” in the ⋮ menu shows old and new values, then “Approve” or “Reject”. The suggest-changes link is now switched on.
- Suggest-changes links, part 1: a second link per tree and a form to send changes. Switched off until the review screen is built. Needs the new `edit_links` and `changes` tables.
- Tree page: “Sign out” is the last item in the ⋮ menu for the owner and admins.
- Tree page: “My trees” and “Settings” moved into the ⋮ menu. The home button has a house icon.
- The site is now called “Chinar Family Tree”.
- The website owner goes straight to the website owner page after sign-in, and can’t create trees.
- The website owner can set daily admin limits for one tree. Needs the new `adds_max` and `deletes_max` columns in `trees`.
- The tree owner can set lower daily limits for admins, in “Admins”. Needs the new `adds_per_day` and `deletes_per_day` columns in `trees`.
- “Upload tree” in Settings for the tree owner. It replaces everyone in the tree with the file, after a warning and the tree name.
- Person page: “+ Family member” and “Edit details” buttons sit below the tree. “+ Family member” shows spouse, offspring and parent. “Edit details” opens the details, with “Delete”.
- Website owner page: search trees by name or email, default settings at the top, and a tree limit for one owner. Needs the new `tree_limit` column.
- A new admin needs a name and a Gmail address. Needs the new `name` column in `admins`.
- New look for the home page and “My trees”, with the chinar leaf.
- A new tree has a name and a description. “Allow adding parents” is only in Settings (on by default). Needs the new `description` column.
- Settings: the home person is chosen by typing a name, like “Search by name”.
- A ⋮ menu with “Recently added people”, “Find myself” and “Make a suggestion”. The owner and admins see “Suggestions”. Needs the new `suggestions` table.
- Text boxes look like the search box, with even spacing.
- Person page works like the old site: one “Edit” button opens the sub-options. “Delete” sits beside “Cancel” and “Save” in “Edit details”.
- “Share on WhatsApp” on each person’s page. It uses the tree’s share link.
- Removed “Make home person” from the person page. The home person is chosen in Settings.

- “Add son or daughter” is now “Add offspring”.
- Removed “Link someone already in the tree”.
- “Settings” for the tree owner: tree name, home person, “Allow adding parents”, share link, admins, download tree and delete tree. It replaces the “Share” button.
- Share and Admins boxes have proper spacing.
- “Contact us” with an email address on the home page and “My trees”. People limit messages point to it.
- Website owner page. Change the default limits, see all trees without their people, change one tree’s people limit, and suspend or restore a tree.
- Tree admins. They can add, edit and delete people, with daily limits on adding and deleting.
- Share a tree with a view link. It can be extended, replaced or turned off. Viewers don’t see years.
- Gmail sign-in and sign-out. The website owner is recognised.
- Create one tree, import a data file and view it. Choose the home person.
- Add people: yourself in an empty tree, then a spouse, son or daughter, or parent.
- Edit a person’s details from their page.
- Delete a person. Someone with children, or whose removal would cut anyone off, can’t be deleted.
- “My trees” page. Each tree has its own address, and every request checks the owner of that tree.
