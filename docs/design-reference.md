# Begin design reference

Source of truth: `assest/Screen Recording 2026-12-23 at 9.20.50 PM.mov` (3 min 42 s, 3348 × 1660,
recorded on a Retina display, so one CSS pixel ≈ 2 recorded pixels and the viewport is ≈ 1674 × 830).
Every frame was extracted at 2-second intervals and the key screens were cropped at full
resolution to read type, colour and stroke details. Timestamps below refer to the recording.

## 1. Page inventory and flow

| Time      | Screen                                        | URL seen in status bar               |
| --------- | --------------------------------------------- | ------------------------------------ |
| 0:00–1:20 | Marketing site (one long page)                | `/`, `/#how-it-works`, `/#questions` |
| 1:22–1:30 | Sign up — "Join your campus"                  | `/signup`                            |
| 1:32–1:34 | Onboarding 1 — "How are you starting?"        | `/onboarding`                        |
| 1:36–2:26 | Onboarding 2 — "Make your page"               | `/onboarding`                        |
| 2:28–2:30 | Requests (empty)                              | `/app/requests`                      |
| 2:32–2:38 | Today dashboard                               | `/app`                               |
| 2:40–2:46 | People — profile side panel, Say hello dialog | `/app/people`                        |
| 2:48–2:56 | People — Today's five, Campus map             | `/app/people`                        |
| 3:04–3:08 | Open calls                                    | `/app/open-calls`                    |
| 3:10      | Ventures (list + detail)                      | `/app/ventures`                      |
| 3:12–3:14 | Start a venture                               | `/app/ventures/new`                  |
| 3:16–3:22 | People — more people, profile panel           | `/app/people`                        |
| 3:26–3:30 | Requests, Messages (empty)                    | `/app/requests`, `/app/messages`     |
| 3:32–3:34 | Updates                                       | `/app/updates`                       |
| 3:36–3:40 | My page (profile editor)                      | `/app/me`                            |
| 3:42      | Settings                                      | `/app/settings`                      |

Flow: landing → Join begin / Log in → sign up → onboarding (Your start → Your page → Your campus)
→ app. Inside the app the floating pill is the only primary navigation; My page is reached from
the name/avatar in the top bar and Settings from a button on My page.

## 2. Visual language

Minimal, editorial, friendly. White canvas, black ink, one coral accent, thin grey hairlines,
rounded rectangles, generous whitespace, and hand-drawn black-outline characters.

### Colour tokens (sampled from frames, converted to sRGB)

| Token                 | Value     | Used for                                                                             |
| --------------------- | --------- | ------------------------------------------------------------------------------------ |
| `--color-ink`         | `#141414` | Text, primary buttons, nav pill, outlines                                            |
| `--color-paper`       | `#FFFFFF` | Page background, cards                                                               |
| `--color-surface`     | `#F6F6F4` | Inputs, sentence panel, preview panels, chips                                        |
| `--color-surface-2`   | `#EFEFEC` | Hover on surface, skeletons                                                          |
| `--color-line`        | `#E9EAE6` | Hairline separators, card borders                                                    |
| `--color-line-strong` | `#D6D6D2` | Input borders, secondary-button borders                                              |
| `--color-muted`       | `#6E6E6B` | Secondary text (dates, labels)                                                       |
| `--color-faint`       | `#A3A3A0` | Placeholders, disabled                                                               |
| `--color-coral`       | `#F25C3C` | Accent: Post an ask, preview cards, active map building, progress, "Why you two" dot |
| `--color-coral-soft`  | `#FDE3DC` | "Needs help" badge, selected building halo                                           |
| `--color-coral-ink`   | `#D9442A` | Coral text on white ("Why you two:", error text)                                     |
| `--color-blush`       | `#F7A99A` | Character cheeks                                                                     |

### Typography

- **Display/headings:** a tight grotesk with a single-storey `g` and confident bold weight
  (closest open font: **Bricolage Grotesque**, weight 600–700, letter-spacing −0.02 em).
  Hero 64 px / 1.05; page titles 28 px; section titles 20–22 px; card names 17 px.
- **Body/UI:** **Inter**, 14–15 px / 1.5. Labels 13 px medium. Secondary text 13 px muted.
  Overline labels in panels use 11 px uppercase with 0.08 em tracking ("THE PROBLEM", "CAN HELP WITH").
- The "Today's table" sentence uses the display face at 34 px with inline select pills.

### Shape, borders and elevation

- Radii: 8 px (chips, small buttons), 10 px (inputs, buttons), 14 px (cards), 20 px (panels),
  999 px (pills, nav, avatars).
- Hairlines 1 px `--color-line`. Selected list items and selected cards use a 2 px ink border.
- Signature "pop" button shadow: secondary buttons such as "Say hello", "Hello" and the coral
  "Post an ask" have a hard 2 px ink offset shadow at the bottom-right. Primary buttons are
  flat black.
- Cards have almost no shadow. The hovered/selected person card lifts slightly with a soft
  shadow and tilts about 1°.

### Spacing and layout

- App content column: max 1284 px wide, centred, with 160 px gutters at 1674 px.
- Top bar: 58 px tall with a bottom hairline. Logo left, 420 px search centre, name + avatar right.
- Page header: title + muted subtitle on one baseline, then a hairline, then content (24 px gaps).
- Today uses three columns, ≈ 250 / 640 / 305 px with 48 px gaps.
- Open calls and Ventures use a two-column master/detail layout, ≈ 380 px list + flexible detail.
- The editors (Make your page, Start a venture, My page) use a two-column form + sticky
  preview, ≈ 850 / 400 px.

## 3. Components observed

| Component           | Details                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Floating nav pill   | Black, 999 px radius, ≈ 420 px wide, centred 24 px from the bottom. Seven icon buttons: Today (house), Open calls (megaphone), People (two people), Ventures (rocket), Requests (inbox tray), Messages (speech bubble), Updates (bell). The active item expands into a white pill with icon + label. The bell destination is labelled "Updates". |
| Top search          | Rounded 10 px surface field with a magnifier and the placeholder "Search people, ventures and asks".                                                                                                                                                                                                                                             |
| Buttons             | Primary black (white text), secondary white with a 1 px border, coral accent, pop variant with offset shadow, text link. Heights 34–44 px.                                                                                                                                                                                                       |
| Inputs              | 40 px, 1 px `--color-line-strong` border, 8–10 px radius, 2 px ink border on focus. Labels above in 13 px medium. Character counters below ("0/200", "13/280").                                                                                                                                                                                  |
| Tag input           | Chips inside the input ("web Dev ×"); Enter adds, × removes.                                                                                                                                                                                                                                                                                     |
| Segmented control   | Grey track with a black selected segment (Availability, Stage, Five for today / Campus map, Received / Sent).                                                                                                                                                                                                                                    |
| Toggle              | Small pill switch; black when on.                                                                                                                                                                                                                                                                                                                |
| Chips               | Grey surface chips ("Figma", "3 h a week"). Stage chips are black when current ("Idea", "Launched"). Coral-soft "Needs help" badge, grey "Update" badge.                                                                                                                                                                                         |
| Stage progress      | Four segments Idea → Building MVP → Launched → Has users; the current segment is coral, the rest grey. Labels below, plus "Step 1 of 4". The venture preview uses a dotted track with a walking character marker.                                                                                                                                |
| Character avatar    | Circle crop of a character head on a pale grey background; in map pins it has a 2 px ink ring with a pointer tail (coral ring when the building is selected).                                                                                                                                                                                    |
| Side panel          | 470 px right sheet over a 40 % grey scrim, close × in a circle. Header shows character, name and academic line. Body sections are separated by hairlines. Sticky footer with Save and a full-width black "Say hello to {name}".                                                                                                                  |
| Dialog              | 380 px white card, 12 px radius, title with avatar, textarea with a prefilled note, muted footnote "Rohit sees your page.", Cancel / Send note.                                                                                                                                                                                                  |
| Empty state         | Centred display-face title ("Nothing waiting at your gate"), muted line, illustration on a ground line (character + gate with coral dots).                                                                                                                                                                                                       |
| Toast/speech bubble | Black rounded label next to a circular character avatar (landing page companion).                                                                                                                                                                                                                                                                |

## 4. Illustrations

Hand-drawn, flat, black-outline (≈ 3 px at 1×) on white, with coral as the only accent and
light-grey fills for depth.

- **Characters:** tall rounded-rectangle ("bean") bodies, two round eyes with black pupils and
  white highlights, pink blush ovals, small smile or open mouth, stick arms ending in small
  white round hands, stick legs with black feet. Variants come from hair and props:
  - hair: short fringe, bun with a coral band, side ponytail with a coral tie, long bob,
    curly, beanie with a pom-pom, headband (coral);
  - props: laptop, sketchpad with a squiggle, clipboard with a checklist, notebook with a coral
    bookmark, circuit board, megaphone, camera, light bulb, pen.
- **Buildings:** hostel (windows, a coral window, solar panel, laundry line), library
  (columns, pediment, clock), canteen (striped coral awning, bunting with coral bulbs,
  counter, stools), lab (factory roof, flask with coral liquid, bicycle), campus gate (arch,
  railings, lamp post, coral flag).
- **Scenes:** round table with characters and laptop/mug/books ("Your seat" tag), long
  table with characters (Pull up a chair), a lone chair with a coral seat (Messages empty
  state), a gate on a ground line (Requests empty state), a corkboard with pinned notes, and
  a phone showing a group chat.
- In the app, each person is drawn as one of these characters. The preview card puts the
  character on a coral panel.

No separate asset files were supplied (the `assest/` folder holds only the recording), so the
illustrations are redrawn as React SVG components in the same style. See
`apps/web/src/components/illustrations/`.

## 5. Screen details

### Marketing site

1. **Header:** a floating white bar with a hairline border, logo + "begin", links How it works /
   Campus / Ventures / Questions, a "Log in" outline button and a "Join begin" black button.
2. **Hero:** dotted grid background. "Find the people closest / to your next breakthrough.",
   then "Good pick. Scroll, and {Name} walks the campus with you." A character picker shows
   the name/skill ("Kabir · Hardware") and six character thumbnails; the selected one is on
   coral. Below, a ground line with the hostel left, the
   chosen character centre and the gate right.
3. **"You have the idea. Not the team.":** "So you post in the class group. Keep scrolling and
   watch what happens to it." A phone mock of a busy group chat where the ask gets buried.
   Companion bubble: "Oh no. Your ask is getting buried."
4. **"Pin it where people can see it.":** "On Begin your ask does not scroll away. It stays up
   until the right person sees it." The coral ask note lifts out of the chat.
5. **"Pin your ask on the campus board.":** "Drag a note onto the board. People on your campus see
   it first, then nearby campuses." Example asks ("drag one, or tap it"): Need a designer for a
   hostel laundry app (4 hrs a week · Hostel block C), Want a teammate for the hackathon (This
   weekend · Lab), Looking for someone to film a demo (One evening · Canteen). A pale grey board
   ("Noticeboard · Hostel block C") with an ink outline and white notes on black pins; your own
   notes are coral, and a dashed outline marks a free spot while you drag. "Clear the board". Companion:
   "Pin it! People nearby will see it."
6. **"Walk your campus.":** "Every building has someone asking for help. Your campus comes first,
   then nearby campuses, then your city." Tabs: Your campus / Nearby campuses / Your city. A
   horizontally scrolling street (Hostel, Library, Canteen, Lab, Nearby campus, Your city) with
   ask cards floating above each building (the active one coral), a coral progress rail with
   building labels, and a "To the city →" card at the end. Companion: "Walking... everyone here
   is asking for something."
7. **"What can you give?":** "Pick a skill and the hours you have. You will see the kind of asks
   that need you." "I can [Design | Code | Write | Film | Hardware | Research] for [2 hours | 4
   hours | 8 hours] a week." A live sentence in coral ("I can design for 4 hours a week.") and a
   card listing matching example asks with "Say hello" buttons, ending "Join to see real asks
   from your campus".
8. **"One person is a plan.":** "Keep scrolling. Watch who joins." Characters join with coral arcs
   ("Meera · Design", "You · Growth", "Sana · Writing"). Companion: "People are joining. Keep
   going."
9. **"Ventures taking shape on Begin.":** "Examples of the pages teams keep here: what they make,
   how far they have got, and the one seat they still need to fill." A list (Washr · App,
   Tiffin Run · App, Bench · Hardware, Seniors Say · Media, Fest Desk · Service) driving a
   stack of venture cards (logo letter, name, type/place, "Example" tag, one-liner, stage
   progress, characters with a coral "Your seat?" tag, "Looking for {role} · {hours}", Say
   hello). Companion: "These started with one ask."
10. **"Questions people ask first.":** "The short answers. If yours is not here, ask the first
    person who says hello. They asked it too." Filter chips All / Starting out / Ideas and
    privacy / Teams and time. Accordion rows with + (a coral × when open) and a muted category
    caption under the answer. Companion: "Ask away. Nothing is a silly question."
11. **"Pull up a chair.":** a coral panel. "Find your people and build your thing, starting inside
    your own campus gate." "I am joining as a" Founder / Builder / Curious, an email field and
    "Join begin". "Use your college email so people know where you study." A long-table
    illustration with "{Name}'s seat". Companion: "Saving you a seat, {role} person."
12. "That's the end of the campus. Go say hello."
13. **Footer:** "Your campus has the team. Go say hello." plus a blurb, Start on Begin / Read the
    questions; columns Explore (How it works, Walk the campus, Ventures, Questions), Account
    (Join Begin, Log in, Pick your character) and Legal (Privacy). "© 2026 Begin", "Example
    people, places and ventures on this page", "Back to top". A giant grey "begin" wordmark
    with letters that darken on hover; a character runs behind them and peeks out of the letter
    you point at (leaning out of the holes of b, e and g like a window, over the dot of i, sitting on top of n).

A circular companion avatar stays fixed bottom-left and shows a black speech label that
changes per section.

### Sign up / Log in

Split screen. Left (≈ 45 %): logo, "Already on begin? [Log in]" top right; centred 350 px form:
"Join your campus", "Make a page. Find your people.", "Continue with Google", an "or" divider,
Full name, College email (placeholder name@college.edu), Password (placeholder "At least 8
characters"), black "Create account" (it changes to "Creating account" while pending) and the
footnote "You decide what others can see on your profile." Errors appear in coral above the
button ("An account with this email already exists. Please log in."). Right: a coral panel,
"Your seat is waiting." / "Make a page and the people near you can find you.", and the round
table illustration with a "Your seat" tag.

### Onboarding

Header: logo left and a three-step indicator centred (Your start · Your page · Your campus), with
a coral bar above completed and current steps.

1. "How are you starting?" / "This sets up your first page. You can change it later." Two
   selectable cards (illustration on a grey tile, coral when selected, ink border): "I have an
   idea" (Make a venture page and ask for the help you need), "I want to join a team" (Show
   what you make and find a venture to work on). A full-width black Continue.
2. "Make your page" / "People on your campus read this before they reply. Short answers are
   fine." Sections, each with a hairline: **About you** (Full name; College + Year; Branch +
   Weekly hours you can give; Bio), **What you bring** (Skills tag input; Interests tag input;
   Looking for tag input + Something you made link; Availability segmented: Open to join /
   Looking for co-founder / Just exploring), **Links** (LinkedIn, GitHub, Twitter, Portfolio),
   **Privacy** (Hide my year, Hide my branch, Allow intro requests). Footer: Back / Finish my
   page (it shows "Saving" while pending). A sticky preview on the right: "Your page, as people
   near you see it", a coral card with the character, the name, "{branch}, {college}" (default
   "Your branch, your college"), chips "{n} hours a week" (black) + availability, "Can help with"
   (default "Your skills appear here"), "Something you made" (default "Your first piece of
   work"), and the caption "Preview. It fills in as you type."

### Today (`/app`)

Header row: "Good evening, Anshul" + muted date "Wednesday 23 December"; right side "On your
campus / 13 people to meet" + an overlapping row of avatar heads (coral rings). Then three columns:

- **Your day:** list rows with an icon tile: Requests (Nothing waiting), Messages (All read),
  Open calls (5 near you); "Your ventures" with a dashed "+ Start a venture" card.
- **Feed:** the user's avatar + "What do you need help with?" field + coral "Post an ask". Tabs
  For you / Asks (underline; the recording's Updates tab was dropped, venture updates stay in For you). Activity cards: venture monogram tile (black, white
  initials), name, kind ("Looking for help" / "Venture update"), a badge ("Needs help" coral-
  soft / "Update" grey) and a date; the body; tags (the stage chip is black, then skills, then
  hours); actions Relate (heart), See venture (speech icon), Save (pin) and a pop "Say hello".
- **Discovery:** "Meet someone" rows (avatar, name, academic line, coral bullet "Can help with
  X", outline Hello pop button).

### People (`/app/people`)

- **Today's table** sentence panel (surface, 20 px radius): "I need [someone who designs ▾]
  for [my idea ▾], about [3 h a week ▾]." with a segmented "Five for today | Campus map" and
  "Showing **{college}**, then nearby".
- **Today's five:** "Picked for this need. A new five tomorrow at 9." Cards ≈ 245 px with a
  character standing on a ground line, the name, "Branch, Year", a one-liner in the display
  face, a coral-bullet "Why you two: {Name} can help with {skill}.", chips (hours, availability)
  and the actions "Say hello" (black) + "Save".
- "Open to join right now" and "More people on your campus": compact rows of person chips.
- **Profile panel** (click a card): character, name, academic line; "Why you two"; In their
  words; Looking for; Can help with (chips) + Time each week ("About 6 hours"); Something they
  made (link card); footer Save + "Say hello to {first name}" (it becomes a disabled "Note sent"
  afterwards).
- **Say hello dialog:** prefilled "Hi Rohit, I'm working on an idea and need someone who designs.
  About 3 hours a week. Want to have a look?"
- **Campus map:** a white card with building tiles (Hostel, Library, Canteen, Lab) drawn as
  outlined rounded rectangles on dashed paths, a black count badge, and avatar pins above.
  The selected building gets a coral outline and pins. The side card lists "{Building} / N
  people here" with rows (avatar, name, skills, Say hello; "Sent" once sent) and "Tap another
  building to see who is there." Caption: "People are pinned by what they do: makers at the lab,
  researchers and writers in the library, designers and filmmakers at the canteen."

### Open calls (`/app/open-calls`)

"Open calls / Help someone build. Pick an ask to see everything about it." and a black "Post an
ask". Left list cards (avatar, title, venture, "8 hours a week"); the selected one has a 2 px
ink border. Right detail card: character, title, venture name, description; Skills needed
(chips); How far the venture is (stage progress + "Step 1 of 4"); Time each week; Kind of role;
What you get; actions "I can help" (black) + "See the venture" + "Talk about it", only on other
people's asks and only for people who came to join a team. Once
taken the button reads "You are helping"; clicking it again undoes it.

### Ventures (`/app/ventures`, `/app/ventures/new`)

"Ventures / What students here are working on." and "Start a venture". Master list (avatar,
name, stage, "N open calls") with a detail card: character, name, topics, one-liner, How far it
is (stage progress), The problem / The idea (its heading in red) in two columns, and Open calls. The problem and the
idea fold after four lines behind "Read more", here and in the preview below.
Start a venture: "Fill in the left, watch your page appear on the right." Cards: **The basics**
(Name, Topics tag input, One line about it with 0/200), **The problem** (Who has it, and why does
it hurt?, with 0/400) and **Your idea** (What will you build to fix it?, with 0/400), **How far it is** (Stage
segmented, "You can change this later"). A sticky footer "Add a name and one line to continue."
with Cancel / Create the page. Preview: "Your venture page, as the campus sees it", a coral
card, the name (grey placeholder "Your venture"), "Your one line appears here", a stage chip, a
dotted stage track with a character marker, THE PROBLEM, OPEN CALLS ("Add them after you create
the page").

### Requests, Messages, Updates

- **Requests:** "Requests / A conversation starts once a request is accepted." Segmented
  Received / Sent; a large rounded card containing the empty state "Nothing waiting at your
  gate" / "When someone asks to work with you, they arrive here." + the gate illustration.
- **Messages (empty):** "Your seat is saved" / "Once someone accepts your request, the
  conversation opens here." + a black "Find people" button + the chair illustration.
- **Updates:** "Updates / What changed on ventures around you." A bordered list of rows: avatar,
  bold title ("Notes bot needs help: Design the booking screen", "Canteen queue started a
  page") and a muted meta line ("8 hours a week · 20 Dec").

### My page and Settings

- **My page:** "My page / This is what people see before they reply." and a "Settings" button.
  Cards: About you (Name, College, Short bio up to 280 characters with 13/280, Year, Branch,
  Hours each week), What you bring (Skills, Interests), What you want (Looking for, Status),
  Links (LinkedIn, GitHub, Portfolio, Twitter), Past work ("A poster, a script or a half-built
  page all count."; Title, Link, Add past work; "0 added"). A save bar after the last card "Everything is
  saved." / "Save changes". Right: a completeness ring "90% · Your page is taking shape · Add one
  piece of past work", the preview card, and "Next steps" (Add one piece of past work, Add a
  link to your work).
- **Settings:** "Settings / Control what others can see and how you sign in." A full-width Saved
  card ("Kept on this device") with a tile per saved ask, latest first; a tile opens the ask and
  its pin removes it. Privacy card
  ("Changes save instantly": Hide my year, Hide my branch, Allow intro requests), Alerts card
  ("This browser": Desktop alerts), Account card ("Signed in as {email}", Log out).

## 6. Motion

Subtle and quick (150–250 ms, ease-out): the nav label expands, cards lift on hover, the panel
slides in from the right with a scrim fade, the dialog scales from 0.98, FAQ rows expand, and
the landing sections reveal on scroll. `prefers-reduced-motion` disables the movement.

## 7. Responsive behaviour

The recording shows desktop only. Assumptions, following the same visual identity:

- ≤ 1100 px: Today drops the discovery column below the feed; master/detail layouts narrow
  the list.
- ≤ 820 px: one column everywhere. Master/detail becomes list → detail sheet. Preview panels
  move under the forms. The top search collapses to an icon button that opens a full-width
  search.
- ≤ 560 px: the floating pill stays at the bottom, spans the width minus 12 px, and shows
  icons only (the active item keeps its label). Pages add bottom padding so the pill never
  covers content.

## 8. Assumptions (behaviour not visible in the recording)

- Onboarding step 3 ("Your campus") is never shown. After "Finish my page" the recording jumps
  into the app, so step 3 is implemented as the save/confirmation moment, and the app opens on
  Today (or on Start a venture when the user chose "I have an idea").
- The login page mirrors the sign-up layout ("Welcome back").
- Messages with conversations, Notifications, Search results, Venture detail with members, and
  the Post an ask dialog are never shown populated; they are built from the same components
  (list cards, detail cards, dialogs, chips).
- "Relate" and "Save" have no visible result in the recording. Here Relate became "Like" (a heart
  that fills coral and notifies the post's creator) and Save keeps the post in Settings → Saved.
  People cannot be saved, so their card and side panel have no Save button.
