# Golf Scores

See the [feature roadmap](ROADMAP.md) for proposed improvements, priorities, and open coaching decisions.

A score and stats tracker for high school and junior high golf teams. Each golfer gets a
private link to enter their own round scores; the coach gets an admin
dashboard showing the whole roster's rounds and stats.

## Public leaderboard

The home page links to [Team Leaderboard](leaderboard.html). Anyone can view
results without signing in. Boys and girls compete separately within each
school level and year. Varsity, JV and unassigned members of the selected
roster compete together. Each school level opens its own default year.

Players on the roster with a matching boys or girls designation participate
automatically. The public API returns first names, last initials, round counts
and qualifying statistics for the top five places in each category, including
ties. A category requires three eligible players. Across categories, more
than five players may appear. No private links, full roster records, notes,
individual scorecards or round IDs are returned. Review this visibility before
deploying the leaderboard migration.

Scoring average needs 54 holes. Tournament scores and holes count double
in scoring averages, once toward eligibility. Low nine and low 18 are separate.
Fairways require 30 recorded chances, greens and putting require 54 tracked
holes, and birdies use recorded totals. Improvement is a positive drop in
scoring average per 18 between the previous five rounds and the latest five.
Rankings use the displayed precision and recalculate on every page load.

## Supabase setup

GitHub Pages serves the static site. Supabase PostgreSQL stores team data in the
private `golf` schema. The browser calls `public.golf_api` over HTTPS for
private data and `public.golf_leaderboard` for public standings. Players
authenticate with their private link, and coach sessions last six hours.
Anyone with a player code can read and edit that player's open-season scores.
Keep the links private. There is no application-level rate limiter.

1. Sign in to Supabase with your personal GitHub account and create a dedicated
   project with the Data API enabled. Run the SQL files in
   [supabase/migrations](supabase/migrations) once in filename order in the SQL editor.
2. Set the coach password separately using `select golf.set_password('REPLACE_WITH_A_UNIQUE_PASSWORD');`
   in a private SQL session. Use 12 or more characters, up to 72 bytes. Avoid saving
   the plaintext in shared SQL history or source control. Rotation ends all sessions.
3. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in
   [config.js](assets/js/config.js) using the project's URL and public
   `sb_publishable_...` key. Never put a database password, secret key, or service
   role key in this repository.
4. For a new team, open admin.html and choose **Add New Year**. For an existing
   team, import first. Verify login and player history locally before publishing
   the static files to GitHub Pages. Keep the same site URL for existing links.

### One-time transfer from Google Sheets

Keep the original Apps Script deployment available during the transfer.
Pause score entry and back up the sheet. In a private terminal, supply the
old coach password as `SHEETS_PASSWORD` and the new one as `GOLF_PASSWORD`
through the environment. Run `node scripts/import-sheets.cjs` with Node 22+
and clear the variables afterward. The script reads the old API in memory,
normalizes blank fields, imports all five datasets in one transaction and
checks row counts, identities, populated fields and all player links. Missing season
IDs referenced by scores or memberships receive locked "Recovered season" labels.
Import requires
an empty destination and a coach session. To repeat verification without writing
data, run `node scripts/import-sheets.cjs --verify-only`.
If verification fails after import, inspect the destination before retrying.
Check season locks, player links and several scorecards before switching
traffic. Retire the old web app after verification to prevent stale writes.
The legacy `apps-script/` directory is retained for migration reference.

### Add players and distribute links

1. Visit `https://<your-pages-url>/admin.html`, log in with the admin
   password from step 2.
2. Open **Year Management**, edit the season and choose **Add Player & Generate Link**.
   Copy the new link and send it privately to that player.
3. Players open their link, bookmark it, and use it across seasons until a coach replaces it.

### Recover an unfinished round

Player and coach forms save an encrypted draft in the current browser as
fields change. Wait for **Draft saved on this device** before leaving. Reopen
the same season and choose the draft on the dashboard, or reopen the same
round form and select **Resume draft**. **Discard draft** removes only that
local copy. Successful submissions clear it automatically.

If a save fails, retry the same draft. Each new draft carries a unique
submission ID. Supabase returns the original round for an identical retry.
If the first save succeeded and the draft has since changed, check the saved
round and edit it instead. Starting a fresh draft creates a separate round.

Drafts require browser storage and Web Crypto. They cannot be recovered on
another device, after clearing site data, or after a private browsing session
ends. An internet connection is required to open the form and submit scores.

### Replace a lost link

Open the player's details on the coach dashboard. On mobile, open **Player
settings**. Choose **Replace link**, confirm the player's name, then use
**Copy Link** and send the replacement privately. If the connection drops,
reload the roster and copy the current link before attempting another replacement.

Replacement invalidates the old link for future requests. It cannot erase
information that was already displayed or copied. The player's old drafts
cannot be resumed with the replacement. Coach drafts, memberships, round
history, and personal records are preserved.

## Branding

The site uses the Ambrose Athletics color scheme (navy `#1b325e`, columbia
blue `#6d87a8`, gold `#e0aa0f`, blue-gray `#d7e1e7`, warm gray `#eaeaea`),
defined as CSS variables at the top of `assets/css/styles.css` — change
those to re-theme the whole site.

Buttons, inputs, and type also follow [theambroseschool.org](https://www.theambroseschool.org)'s
own style: "Open Sans" for body/UI text (loaded from Google Fonts) with a
plain serif ("Times New Roman", matching their own declared heading font)
for headings, sharp 3-4px corners rather than heavily rounded ones, and
uppercase, letter-spaced text on buttons and field labels.

The header on every page references a logo file at
`assets/img/ambrose-golf-logo.png` (also used as the favicon). If that file
is ever missing, the header just shows text — no broken-image icon.

## Customizing the course list

The "Course" dropdown on the entry form is populated from
`assets/js/courses.js`. Each entry is `{ name, city }`, optionally with a
`pars` array of 18 numbers (one par per hole) and a `tees` array (one
`{ name, rating, slope }` per tee box), both sourced from a real scorecard
— see each entry's `source`/`teeSource`. When a course has `pars`, selecting
it on the entry form fills in every hole's par automatically and locks the
Par field so it can't be fat-fingered; courses without verified `pars` (and
the "Other / not listed" option) leave Par editable, defaulting to 4. Edit
this file to add, remove, correct, or reorder courses — and to add `pars`/
`tees` for any course you've confirmed the data for.

The admin dashboard's round editor never locks Par, but picking a course
there still fills in that course's real pars for you (leaving them
editable) — it just updates the Par column in place, so anything already
typed in Score/Putts/etc. is left alone.

Similarly, the Tees dropdown lists a course's verified tee boxes (showing
each one's rating/slope); picking one fills in Course Rating and Slope
Rating for that round automatically. Picking "Other / not listed" (or a
course with no verified tees) reveals manual Tee Name / Course Rating /
Slope Rating fields instead — rating and slope are optional everywhere, but
a round without them can't get a score differential (see below).

The Fairway control records the tee-shot result on par 4s and 5s: **Hit**,
or the miss direction (**Left**, **Right**, **Long**, **Short**). It
defaults to Hit. Every miss direction counts as a missed fairway for
Fairway % and SG: Off the Tee. Rounds entered before miss directions
existed keep their plain "Miss" value.

Par 3s never have a fairway to hit: the Fairway control is hidden
entirely (not just grayed out) for any hole marked par 3, on both the entry
form and the admin editor, and those holes are excluded from the Fairway %
calculation.

Players can edit their own rounds: each row in **Recent Rounds** on the
player page has an **Edit** button that loads the round back into the entry
form, and saving updates the round in place. The round stays in the season
it was entered in. Editing is turned off once that season is locked.

## Score differential

When a round has a Course Rating and Slope Rating (from picking a verified
tee, or typed in manually), the app computes the standard USGA-style score
differential: `(113 / Slope Rating) × (score − Course Rating)`. For a
9-hole round (or any round shorter than 18), the score is compared against
the matching share of the 18-hole Course Rating — half of it for 9 holes —
and the result is doubled (scaled to 18 holes) so it reads like, and
averages with, a full round's differential. This
normalizes a round for how hard the tee actually played, so it's more
comparable across different courses than raw score — a 90 at a tough course
can be a better round than an 85 at an easy one. It's shown as its own
field ("Differential" / "Avg Differential") everywhere scoring average
shows up, never in place of it. Rounds without a rating/slope on file just
show "—" for differential and are excluded from the average (not treated
as 0). Tournament rounds count double toward average differential, the
same as they do for average score.

## Data tracked per round

For each hole: par, score, fairway result (hit or miss direction; skipped for par 3s), green in
regulation, putts, penalty strokes, and an optional first-putt distance
bucket (0-3/3-10/10-20/20-30/30-50/50+ ft).

From that, the app computes (per player and for the whole team): scoring
average, fairway %, GIR %, putting average, counts of eagles, birdies,
pars, bogeys, double bogeys, and worse-than-double, and two approximate
Strokes Gained stats:

- **SG: Putting** compares each hole's actual putts to an expected-putts
  baseline for its first-putt distance bucket. Only holes where that bucket
  was entered count toward it.
- **SG: Off the Tee** compares the tee shot's outcome (fairway hit or missed,
  on par 4s/5s only — a par-3 tee shot is scored as an approach, not a tee
  shot) against a modeled scratch-golfer baseline. There's no real yardage
  or shot-distance tracking, so this uses a typical yardage for the hole's
  par (or a course's real per-hole yardages, if it ever gets some added to
  `courses.js`) and an assumed drive distance to estimate distance
  remaining — a directional estimate, not a precise measurement.

Both are shown as "vs. baseline" numbers (positive is better, like the real
Strokes Gained stat), useful for tracking a player's trend over time and
comparing teammates against each other — not literal parity with tour pros,
whose baseline these are loosely modeled on. The math lives in
`assets/js/stats.js` (`EXPECTED_PUTTS_BY_BUCKET`, `EXPECTED_STROKES_BY_YARDS`,
`TYPICAL_YARDAGE_BY_PAR`, `DRIVE_DISTANCE_BY_LIE`) if you want to tune the
assumptions.

### Entering just the totals instead of hole-by-hole

Both the player entry form and the admin round editor have a toggle: "Hole
by hole" (the default) or "Just the totals." Totals mode asks for the round
total score and par (required) plus optional fairways hit/attempted, GIR,
putts, and penalty strokes — no 18-row table. It's meant for a round played
without detailed tracking, or entered well after the fact.

Since there's no hole-by-hole detail to classify, totals mode also has its
own optional Eagles/Birdies/Pars/Bogeys/Doubles/Worse-than-Double count
fields — these can't be inferred from just the total score, so if you want
them to show up in the eagle/birdie/par/bogey/double/worse breakdown, enter
them directly. A running "Holes accounted for: X of N" line under those
fields is just a self-check (it doesn't block submission if the counts
don't add up to holes played — someone might genuinely not remember every
hole).

A totals-only round counts normally toward scoring average, score
differential, fairway %, GIR %, putting average, and penalties. These
rounds show a "Totals" badge alongside their date wherever rounds are
listed. There's no hole-by-hole first-putt distance or fairway result to
work from, so totals-only rounds don't contribute to SG: Putting or
SG: Off the Tee.

Each player also has a Sex (Boy or Girl), set when they're added and
editable afterward from their detail view in the admin dashboard.

## Roster sorting and grouping

Use **Assign Teams** beside the Season heading (or **Year Management → Edit**)
to select players, choose Varsity, JV or
Unassigned and click **Assign Selected**. For one player, open their details
from the roster, choose the team and click **Save Team**.
Team assignments belong to a single season. Existing memberships and players
added or copied into a season start unassigned. Reassigning a player moves
their entire season's statistics with them. Removing and re-adding a player
clears the assignment but keeps their scores.

The roster groups players by sex and season assignment. The default view
sorts each group by scoring average. Use the sort menu for score, name or
rounds, or select a column heading to sort by that stat. Select it again to
reverse direction. Missing values stay last. **Advanced Stats** adds
differential, strokes gained and scoring outcomes.

Use **Find a player** and **Min. rounds** to narrow the roster. The minimum
counts the whole season. The period selector limits the displayed stats to
each player's latest five or ten rounds, or the full season. Each group's
team row pools the displayed rounds. The separate season totals still include
everyone on the roster.

## Seasons ("Years")

In **Year Management**, use **Add New Year** to create a four-digit season
for High School or Junior High. Each team type can have its own season in
the same year. Copy returning players from a previous roster, add new
players, or start with an empty roster. A returning player keeps the same
private link and round history.

- Choose **Set as Default Season** for one unlocked season per team type.
  Changing a default replaces the previous choice for that type. Coaches
  return to the default for their last viewed team type. Without a default,
  the previous selection is used when available.
- Players can choose any season on their roster. A link to a specific
  season opens it directly. Otherwise, High School takes precedence if a
  player belongs to both defaults. With neither default on their roster,
  the player opens their newest unlocked season when available.
- Locking a season clears its default and leaves it available for players
  to view. Coaches can still add or correct rounds. The coach round editor
  also lets a coach move a round to another season.
- **Remove from Season** keeps the player's link and scores. Use **Add Existing
  Player to This Season** to restore membership. **Delete Player** permanently
  deletes that player and their rounds across all seasons.

## Tournament rounds count double toward scoring average

The round entry form (and the admin round editor) has a "This was a
tournament round" checkbox. When checked, that round's strokes count twice
when computing scoring average — everywhere scoring average shows up
(player stats, roster, team totals, sorting) — while every other stat
(fairway %, GIR %, putting average, SG: Putting, SG: Off the Tee,
birdie/bogey counts, penalties) is unaffected and uses the round normally. Tournament rounds are called out
with a "Tournament" badge next to the date wherever rounds are listed.

## Performance trends and team heatmap

Players see their own trend chart below Season Stats. Coaches can open the
same chart by selecting a player in the roster. Choose a metric
and the full season, last 10 rounds, or last 5 rounds. Tap a point or use the
arrows to inspect a round. Each point represents one outing, in date order.
With at least two recorded scores, **Score /18** shows a dotted blue average
and a dashed gold trend. The trend fits a straight line through the selected
rounds, counting each outing once. A negative slope means scores are coming
down. Tournament rounds count twice in the scoring average. Other metrics
show a dashed average. Nine-hole scores, putts and penalties are scaled to
18 holes. A gap means the metric was unavailable for that round.

A blank optional stat is unknown. An entered zero counts. Fairway totals
require both hits and attempts, with at least one attempt. For example,
4 hits on 6 attempts and a second round with no hit count still yield 67%.
Entering 0 hits on 6 attempts for the second round changes it to 33%.
Season averages use recorded holes. A putting record requires a complete
putt count for that round.

The coach heatmap uses the selected season's roster and takes the last N
rounds separately for each player. The team row pools those rounds. Select
**How stats are calculated** to see both sets of targets. The selected season's
roster assignment determines which targets apply. Unassigned players use JV
targets. School level and sex do not change these ratings.

| Skill | Varsity strength | Varsity practice focus | JV strength | JV practice focus |
| --- | --- | --- | --- | --- |
| Fairways | ≥ 65% | < 50% | ≥ 55% | < 40% |
| Greens in regulation | ≥ 50% | < 35% | ≥ 40% | < 25% |
| Putts per 18 | < 31 | ≥ 34 | < 33 | ≥ 36 |
| Penalty strokes per 18 | < 1 | ≥ 2 | < 1.8 | ≥ 3.6 |

Values between the two cutoffs are Developing. Ratings use unrounded values.
Player practice suggestions use the latest five rounds and prioritize skills
in Practice focus over Developing. Scores stay unrated. Actual changes from
one period to another, personal records and public rankings are independent
of team targets.

## Coaching Focus (automated advice)

Each player's detail view includes coaching suggestions after nine logged
holes. Putting needs nine tracked holes and driving needs nine fairway
opportunities. Course management advice starts when double bogey or worse
occurs on 10% of holes for Varsity or 15% for JV, with higher priority at
20% and 25% respectively. The shared cutoffs and coaching suggestions live
in [performance.js](assets/js/performance.js).

## Admin capabilities

Select a player to view stats, copy or replace a link, assign a team, and
manage rounds. **Add Round** lets a coach enter scores for the player.
**Edit** opens the saved scorecard or totals. Coaches can correct pars
even on a course with verified pars.

## Local development

The app uses plain HTML, CSS and JavaScript with no build step. Serve the
repo root with a static file server. Use a separate Supabase project for
development.

The dashboard in `assets/js/admin.js` delegates season management to
`admin-years.js` and coach round changes to `admin-rounds.js`. Both editors
use `round-editor.js` for form behavior and submission fields. Keep input
IDs stable because saved drafts refer to those IDs. Shared calculations
live in `stats.js` and coaching targets in `performance.js`.

Run `node --test assets/js/*.test.js` from the repo root. For integration
checks, install `@electric-sql/pglite@0.6.3` and `jsdom@31.3.0` in a
temporary directory and set `NODE_PATH` to its `node_modules` folder.
These checks use a disposable database and synthetic players.

```sh
node scripts/test-api.cjs
node scripts/test-leaderboard.cjs
node scripts/test-leaderboard-ui.cjs
node scripts/test-team-targets.cjs
node scripts/test-round-editor.cjs
node scripts/test-recovery.cjs
```

`.claude/launch.json` runs `.claude/dev-server.py`, a static file server
with caching disabled (so edits show up on refresh instead of serving a
stale cached copy) — used by the Claude Code browser preview, not part of
the deployed site.
