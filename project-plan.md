# Clearity Project Plan

Clearity is an AI-powered journal that helps people notice recurring thoughts, emotions and behaviors. Each observation links back to the entries that support it so the writer can check the interpretation. Clearity offers personal reflections and does not provide diagnoses or therapy.

**First release** — A responsive web app for one person using a private Google account. Development happens locally. Google Sheets stores the journal in the cloud, Google Apps Script runs the backend and the OpenAI API processes selected text.

**MVP success** — The writer can save a long entry, close the app and return to see how it relates to earlier entries. They can open the evidence and correct or delete an entry without leaving outdated observations on the dashboard.

## 1. Product scope

| Screen | What the writer can do |
| --- | --- |
| Dashboard | Review mood history, recent entries, emotion trends and the latest weekly reflection. |
| New Entry | Write in a spacious editor, add an optional title and select a mood from 1 to 5. |
| Entry History | Search past entries and filter by date or mood. |
| Entry Details | Read the full text, edit or delete it, and check analysis status. |
| Patterns | Explore recurring positive and negative themes, open supporting entries and confirm, reject or hide an observation. |
| Settings | Set the time zone, manage AI analysis preferences and review data controls. |

Use a calm sage green theme and keep long entries easy to read on both mobile and desktop. Show a short preview in lists and preserve paragraph breaks in the full entry.

When evidence is sparse, keep the mood chart visible. Explain why a pattern is missing and avoid filling the dashboard with speculative observations.

## 2. Technology stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React, TypeScript | Screens, forms and type-safe application code |
| Styling and UI | Tailwind CSS, shadcn/ui | Responsive design and reusable components |
| Charts | Recharts | Mood, emotion and pattern trends |
| Frontend tooling | Vite | Local development server and production builds |
| Package management | Bun | Install dependencies, run project scripts and maintain the lockfile |
| Local runtime | Node.js (LTS) | Run clasp and Node.js-based tooling where required |
| Backend | Google Apps Script | Access checks, validation, data operations and analysis |
| Storage | Google Sheets | Private workbook containing entries and derived data |
| AI | OpenAI API | Extract structured labels and draft observations |
| Automation | Apps Script triggers | Process pending analyses and prepare weekly reflections |
| Testing | Vitest | Unit tests for validation, data transformations and analysis logic |
| Development | VS Code, clasp, Git and GitHub | Edit locally, sync Apps Script and track changes |

### Development tooling decisions

Use Bun as the project package manager, not as the production backend runtime. Keep the Bun lockfile (`bun.lock`) in version control, and use Bun consistently to install dependencies and run project scripts. Keep Vite for React development and Vitest for unit tests; replacing them with Bun's built-in bundler and test runner is outside the MVP scope.

Google Apps Script runs the backend on Google's infrastructure. Node.js remains available locally for clasp and any tools that require it; no dedicated Node.js server is needed.

| Task | Command |
| --- | --- |
| Install project dependencies | `bun install` |
| Add a dependency | `bun add <package>` |
| Add a development dependency | `bun add -d <package>` |
| Start the frontend | `bun run dev` |
| Build the frontend | `bun run build` |
| Run unit tests | `bun run test` |

Define the corresponding development, build and test scripts in `package.json`. The commands are planned workflows, not evidence of an existing implementation.

### Source control and backend deployment

- Write frontend and backend source code locally in VS Code.
- Use Git and GitHub to track and store the source code.
- Use clasp to synchronize Apps Script-compatible backend files with the Google Apps Script project.
- Authenticate clasp with the owner's Google account and use `clasp push` to upload backend changes. Create or update the owner-only Apps Script deployment separately.
- If using TypeScript on the backend, compile it to Apps Script-compatible JavaScript before uploading. Do not deploy Node.js-only dependencies or the Bun runtime to Apps Script.
- If the HTML Service approach is selected, include the compiled frontend assets in the Apps Script deployment and verify that calls through `google.script.run` work.

GitHub stores the code; Google Apps Script executes it. A Git push does not automatically deploy the backend.

## 3. System architecture

```mermaid
flowchart TD
    A["Writer"] --> B["React interface"]
    B <-->|Journal requests| C["Google Apps Script"]
    C <-->|Read and write| D["Private Google Sheets workbook"]
    C <-->|Selected text and analysis| E["OpenAI API"]
    F["Scheduled triggers"] --> C
```

Keep all backend calls in a React service module. Components request entries and dashboard data through that module without needing to know how rows are stored.

**First integration test** — Try saving and reading a synthetic entry from the local React app through an owner-only Apps Script deployment. Verify that a second account cannot read or change it. If browser authentication or CORS blocks the request, test serving the compiled React interface through Apps Script HTML Service and calling backend functions through `google.script.run`. Keep access private in both designs.

### Proposed HTTP actions

For the HTTP approach, route requests by an allowlisted `action` value. Use `doGet` for reads and `doPost` for changes.

| Method | Actions | Purpose |
| --- | --- | --- |
| GET | `getEntries`, `getEntry` | Return filtered previews or one complete entry. |
| POST | `createEntry`, `updateEntry`, `deleteEntry` | Save changes and maintain related records. |
| POST | `analyzeEntry` | Queue analysis or retry a failed attempt. |
| GET | `getDashboard`, `getPatterns`, `getInsights` | Return metrics, observations and source IDs. |
| POST | `setInsightFeedback`, `updateSettings` | Save feedback and preferences. |

Return the entry ID, version and analysis status immediately after saving. A failed AI request must never require the writer to submit the entry again.

## 4. Data model

Use one private workbook with a tab for each record type. Assign stable IDs so sorting rows never changes a relationship. Store timestamps in UTC and group entries by the writer’s local date.

| Tab | Main fields |
| --- | --- |
| Entries | `id`, `title`, `content`, `mood`, `entry_date`, `version`, `created_at`, `updated_at` |
| Analysis | `entry_id`, `entry_version`, `emotions`, `themes`, `behaviors`, `sentiment`, `summary`, `model`, `prompt_version`, `analyzed_at` |
| AnalysisJobs | `id`, `entry_id`, `entry_version`, `status`, `retry_count`, `updated_at` |
| Patterns | `id`, `name`, `category`, `frequency`, `related_entry_ids`, `last_detected` |
| Insights | `id`, `observation`, `related_entry_ids`, `feedback`, `created_at` |
| WeeklyReports | `week_start`, `entry_count`, `summary`, `related_entry_ids`, `generated_at` |
| Settings | `timezone`, `ai_enabled` |

Store lists as JSON and journal content as literal text. Test long entries before choosing a limit. If a draft exceeds the supported length, keep it intact and explain the limit before submission. Never silently truncate it.

**Editing** increments the version, invalidates the previous analysis and queues a replacement if AI is enabled. Hide affected observations until their evidence has been checked again.

**Deleting** removes the entry, analysis and queued jobs. Recalculate affected patterns, insights and weekly reports. Remove observations that no longer have enough evidence. Discard late AI results for deleted or superseded versions.

## 5. AI analysis workflow

1. **Save first.** Validate the text and integer mood score, then persist the entry. If AI is disabled, stop here.
2. **Analyze in the background.** A scheduled worker picks up pending jobs. Ask for a fixed set of emotion labels, themes, explicitly described behaviors, sentiment and a short summary. Validate the JSON before storing it.
3. **Compare entries.** Group recent analyses by theme. Check whether the emotions and context support the same interpretation. Use summaries first to limit the amount of personal text sent.
4. **Detect recurrence.** Start with at least three distinct entries on two or more days within 30 days. Test this provisional threshold with labeled examples.
5. **Generate an observation.** Verify every source ID against the selected entries. Show the dates and let the writer open each source.
6. **Calculate trends.** Compute counts and averages in application code. Keep self-reported mood separate from model labels. Show sample sizes and leave missing days blank.

### Example using synthetic entries

| Date | Excerpt | Evidence |
| --- | --- | --- |
| May 3 | “I kept rehearsing because I was afraid I’d look unprepared.” | Fear of being judged |
| May 7 | “I worried the team would think I didn’t know enough.” | Fear of being judged |
| May 9 | “Before presenting, I imagined everyone noticing my mistakes.” | Fear of being judged |
| May 11 | “I enjoyed presenting the results and felt proud afterward.” | Positive experience on the same topic |

**Possible insight** — “In three entries this month, you mentioned worrying about how others would judge your work before a meeting or presentation.”

Link May 3, 7 and 9. The May 11 entry shares the topic but does not support this concern.

### Weekly reflection

Every Sunday, process the seven most recent complete local days and compare them with the preceding seven. Show the date range, number of entries and average reported mood for each period. For emotions, show the share of analyzed entries mentioning each label. Count an emotion at most once per entry.

If the comparison period is empty, describe the current week alone. If there is too little evidence for patterns, show mood history and explain the limitation. Save one report per week so retries do not create duplicates.

## 6. Quality, reliability and cost

- **Evaluation.** Test each prompt or model change against synthetic entries with expected labels and evidence links. Include mixed emotions, opposite reactions to the same event and unrelated entries.
- **Job handling.** Track `pending`, `processing`, `completed` and `failed`. Prevent duplicate work for the same entry version, cap retries and offer a manual retry after failure.
- **Cost control.** Set a daily analysis budget and a maximum input length after testing realistic drafts. Keep journaling available when the budget is exhausted.
- **Practical limits.** Measure save time, dashboard load time and trigger runtime as the workbook grows. Revisit storage if long entries or repeated scans become unreliable.

## 7. Privacy and safe feedback

- Restrict the deployment and workbook to the owner. Use Google account access without a separate registration screen.
- Keep the OpenAI key in Apps Script Properties. Exclude credentials, real entries and workbook exports from Git.
- Explain what leaves the app before enabling AI. Send only the text required for each task. Keep journal content and raw AI responses out of logs.
- Treat journal text as data. Validate action names, IDs, versions and model output on the backend.
- Use tentative language and avoid causal claims. For entries suggesting serious distress or self-harm risk, suppress negative interpretations and encourage appropriate support.

## 8. Development roadmap

### Phase 1 — Verify the architecture

- [ ] Set up GitHub, Bun, Node.js, React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Vitest and clasp.
- [ ] Create the private workbook and test owner-only access from the frontend.
- [ ] Save and retrieve a long synthetic entry with paragraph breaks intact.
- [ ] Test the proposed pattern rule against labeled examples.

### Phase 2 — Build the journal

- [ ] Implement creation, editing, deletion, search and mood tracking.
- [ ] Test invalid input, interrupted saves and duplicate submissions.

### Phase 3 — Add AI analysis

- [ ] Implement the job worker, structured output validation and retry limits.
- [ ] Generate patterns and insights with verified source links.
- [ ] Test edits and deletions while analysis is running.

### Phase 4 — Build the dashboard

- [ ] Add mood history, emotion distribution and pattern frequency charts.
- [ ] Connect insights to entry details and save writer feedback.
- [ ] Test empty, sparse and mixed data on mobile and desktop.

### Phase 5 — Automate and verify

- [ ] Schedule weekly reports and test time zone boundaries and repeated runs.
- [ ] Verify access restrictions, AI opt-out and daily usage limits.
- [ ] Document Bun-based setup, clasp deployment and recovery from failed jobs.

## 9. Future options

Consider PostgreSQL and a dedicated Node.js backend if the app needs multiple accounts, more complex queries or longer background tasks. Evaluate embeddings and pgvector if tests show that theme matching misses important paraphrases. Keep the same evidence tests to measure whether the change improves results.

Voice journaling, data export, an installable web app and native mobile support can follow once the core workflow is reliable.
