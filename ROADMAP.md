# Ambrose Golf feature roadmap

Last reviewed December 15, 2026

Help players decide what to practice next. Help coaches plan practice, select a lineup, and recognize improvement across the roster.

The order below is a recommendation. Unchecked items are proposals. Move an item to **Shipped** once it is live and verified.

## Next up — goals and practice

### 1. Personal goals

Give each player one skill to work on and a way to see whether practice is paying off.

- [ ] Let a player choose a season goal for fairways hit, greens in regulation, putts per 18, or penalties per 18. Show the starting value, target, and review date.
- [ ] Show progress beside **Practice focus** after each round. Include the number of rounds with usable data. A missing stat should leave progress unchanged.
- [ ] Let coaches see each player's goal, suggest a drill, and recognize a goal reached. Keep the goal private to the player and coaches.

**First release check** — A player sets a target of 33 putts per 18 from a starting average of 36. Entering 17 putts over nine holes shows 34 per 18 for that round. A round with no putting data leaves the goal average unchanged. Correcting either round recalculates progress.

### 2. Team practice planner

- [ ] Group players by practice need using their goals and last five rounds. Let coaches filter by year, team type, and Varsity or JV, then move players between groups.
- [ ] Show the evidence behind each suggestion. For example, show how often a player three-putted and how many holes recorded putts.
- [ ] Build a printable practice sheet with stations, players, drills, and time per station. Keep private links and coach notes off the printout.

**First release check** — A coach can prepare a putting station and an approach station from the roster on a phone, adjust the groups, and print a single practice plan.

## Then — qualifying and competition

### 3. Qualifying rounds and lineup selection

- [ ] Let coaches designate qualifying rounds and choose a date range, minimum rounds, and number of lineup spots.
- [ ] Show each golfer's counted rounds, scoring average, differential when available, and consistency. Flag ties and incomplete samples.
- [ ] Let coaches save a lineup and alternates for an event without changing season-long Varsity or JV assignments.

**Decide before building** — Should qualifying use raw score, score relative to par, or differential? How should nine-hole rounds, tournament weighting, and ties work? Keep those choices visible in the standings.

### 4. Match and tournament results

- [ ] Create an event once with its date, course, tees, and roster. Attach existing rounds so players never have to enter the same score twice.
- [ ] Let the coach choose how many scores count. Show the team total, counted scores, and outstanding submissions.
- [ ] Produce a printable results sheet. Verify that editing a linked round updates the team total.

## Later — deeper analysis and season review

| Feature | What it helps someone do |
| --- | --- |
| Course and hole history | Prepare for a return visit by finding difficult holes, common miss directions, and penalty patterns. Show sample sizes and use hole-by-hole rounds only. |
| Practice log | Record a drill, attempts, and results, then compare practice with the same skill on the course. |
| Season review | Give each player a printable summary of progress, personal bests, milestones, and one offseason priority. |
| Team recognition | Help coaches find most-improved players and first-time milestones. Agree on minimum participation and comparison periods before ranking anyone. |
| Year-to-year development | Follow a player from Junior High into High School while keeping each season's roster and team records separate. |

## Reliability and privacy

The first two features are implemented and tested locally. Check them off after live verification.

- [ ] **Recover a round in progress.** Save a draft on the device, offer to resume it after a refresh, and prevent duplicate submissions after a connection failure. Clear the draft after a successful save or explicit discard.
- [ ] **Replace a lost player link.** Let a coach revoke the old link without losing the player's scores, memberships, or records.
- [ ] **Individual coach accounts.** Allow separate sign-ins and remove access for a departing coach. Record who changed a score, season, or roster.
- [ ] **Coach exports and recovery.** Export season results without private codes. Test restoring a backup in a separate project before relying on it.

## Shipped

- [x] Supabase storage, private player links, and historical rounds carried over from Google Sheets.
- [x] Four-digit years with independent High School and Junior High defaults, season locks, and season-specific Varsity and JV assignments.
- [x] Mobile coach roster with filters, sorting, skill comparisons, advanced stats, and team totals.
- [x] Player dashboard with trends, recent comparisons, practice suggestions, and separate round entry and editing.
- [x] Season and career personal bests, milestone scorecards, and recent team achievements.

## Release checklist

- Test both team types in the same year, a locked season, and a player who changes teams.
- Check nine and 18 holes, tournament weighting, totals-only rounds, missing stats, and corrected scores.
- Keep scores neutral. Apply practice ratings only to skills. Keep player data and private links out of public files.
- Verify the main task on a narrow phone and a desktop, then update this roadmap with what shipped and any decisions still open.
