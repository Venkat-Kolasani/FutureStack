# Updating the SRM AP Placement Tracker

This runbook is for anyone, human or agent, who updates the public placement tracker at `/srm-ap-placements` with new SRM AP 2027 results. Read all of it before you change anything.

## The privacy rule

The website shows counts only. Student names, registration numbers, email addresses and per-student rows are private, and they live only in the Supabase `placement_private` schema.

| Data | Where it goes | Who can read it |
|---|---|---|
| Company, package, stipend, selection count, overlap totals | `src/content/placements.ts` (public) | Everyone, through the website, `data.md/.csv/.json` and `llms.txt` |
| Student name, registration number, the row per student per offer | `placement_private` schema in Supabase | Only authorized database administrators (dashboard or admin connection) |

Rules:

- Never put a student's name, registration number or email in the repository, a commit message, a PR title or body, a code comment, a test fixture, the website, the data exports, `llms.txt`, or analytics events.
- Nothing in the app reads `placement_private`. Do not add API routes, `supabase.from()` calls, Data API exposure, RLS policies, or grants for `anon`, `authenticated`, or the application `service_role` on that schema. The schema and views are defined in `supabase/migrations/20261212100000_private_placement_records.sql`; the subsequent isolation migration removes application service-role grants.
- Overlap is published only as totals (`PLACEMENT_OVERLAP`), never as a list.

## Which mails count

The source is the placement cell's mail (`cr-cs@srmap.edu.in`) to the 2027 batch. Access to the mailbox is read-only: never send, reply, draft, delete or label mail.

Count only final results:

- `Results`, `Additional Results`, `Partial Results`, `Drive 2 Results`, `PPO Results` and `Summer Internship Results` mails.
- The TCS and HCL result sheets.

Do not count shortlists, online tests, interviews, pre-placement talks, assignments or hiring announcements, even when they list students by name.

Special cases:

- **HCL** stays provisional. Its selections are visible, but they are excluded from every selection total and mass-hiring count until the final count is announced after its additional hackathon round.
- **Off-campus**: companies the placement cell announced, but that were not offered through the placement portal, are labelled off-campus (`off_campus` in the private `companies` table, plus a public note).
- **Declined offers**: keep the private row, set `counted_in_public_totals = false`, add a note, and lower the public count.
- **Summer internship converted to a PPO**: count it once, as the PPO.
- **Stipend vs CTC**: a monthly stipend is never an annual CTC. Keep both, in separate fields.
- **One package for many rows**: when a mail lists one package in a cell shared by every row, apply it to each row and note that in the private `note` column.
- A student with offers from two companies counts twice in selections. Selections are not unique students.

## Update steps

1. **Find new mails.** Search for result mails sent after `DATA_CHECKED` in `src/content/placements.ts`, and read each one in full.
2. **Update the private records first.** In one transaction, insert the company into `placement_private.companies` (if it is new), each student into `students` (`on conflict (reg_no) do nothing`), and one row per offer into `selections`, with `company_name_in_email`, `name_as_announced`, `result_type`, `announced_on`, `role`, `package_text` (exactly as written), the CTC and stipend ranges, `offer_kind` (`full_time`, `summer_internship`, `internship_only` or `ppo`) and `counted_in_public_totals`. Use an authorized database administrator session-pooler connection (not an application service key), since the direct database host is IPv6-only.
3. **Read the totals back.** Read the counted total (`count(*) filter (where counted_in_public_totals)` on `selections`) and `placement_private.overlap_summary`. The public figures must match these.
4. **Update the public aggregates** in `src/content/placements.ts`:
   - Add or change the company entry: name, official website, the same `group` as comparable entries, and offers with a label in the form `'<CTC> LPA · ₹<stipend>/month stipend'` plus the count.
   - Copy `multiple_companies`, `tcs_and_other` and `provisional_and_other` from `overlap_summary` into `PLACEMENT_OVERLAP`.
   - Set `DATA_CHECKED` to the date of the newest mail you checked.
5. **Update the hard-coded figures**, which the tests and smoke check enforce:
   - The "last checked on" date in `src/app/(marketing)/srm-ap-placements/page.tsx`.
   - The tracker paragraph in `docs/DOCUMENTATION.md`: totals, company count and checked date.
   - The placement line in `public/llms.txt`.
   - The two total assertions in `scripts/seo-smoke.mjs`.
   - The expected numbers in `src/content/placements.test.ts`, `src/content/placement-analytics.test.ts`, `src/components/placements/PlacementAnalytics.test.tsx`, `PlacementDirectory.test.tsx` and `PlacementsPage.test.tsx`.
6. **Verify.**
   - Run `npm run test:ci`, `npm run build`, `npm run test:seo`, `npm run check:architecture` and `git diff --check`. Local builds need `CI=true` plus the placeholder Clerk keys from `.github/workflows/ci.yml`.
   - Then confirm that `git diff --cached | grep -E 'AP[0-9]{11}'` prints nothing, and that no student name appears in the diff.
7. **Open the PR with aggregates only**: companies, counts, packages, stipends, the new totals and the overlap totals.
