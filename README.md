# Clearity

A private journal that helps you notice what repeats in your thoughts, emotions and habits. Each observation links back to the entries behind it, so you can check it yourself.

Clearity offers personal reflections. It is not a diagnosis or therapy tool.

## Screenshots

All screenshots use sample data.

| Overview (light) | Overview (dark) |
| --- | --- |
| ![Overview in light mode](docs/overview-light.png) | ![Overview in dark mode](docs/overview-dark.png) |

| Journal | New entry |
| --- | --- |
| ![Journal history with search and filters](docs/journal-light.png) | ![New journal entry form](docs/new-entry-light.png) |

| Profile | Settings |
| --- | --- |
| ![Profile page](docs/profile-light.png) | ![Settings page](docs/settings-light.png) |

## Features

- Write entries with a 1–5 mood score
- Search and filter past entries by words, mood and date
- See your mood over time
- Optional AI analysis of emotions and recurring themes (off by default)
- Light and dark mode

## Tech stack

React, TypeScript, Vite, Tailwind CSS, Recharts, Bun, Vitest, Google Apps Script, Google Sheets and the OpenAI API.

## Run locally

```bash
bun install
bun run dev
```

Local mode uses sample data kept in memory. Nothing is saved or sent anywhere, and the AI results shown are examples.

```bash
bun run test
bun run build
```

## Deploy your own private journal

Entries are stored in a Google Sheet in your own account, and the web app is accessible only to you.

1. Enable the [Google Apps Script API](https://script.google.com/home/usersettings).
2. Create the project and upload the code:

   ```bash
   bunx clasp login
   bunx clasp create-script --type standalone --title Clearity --rootDir apps-script
   git checkout apps-script/appsscript.json
   bun run push
   bunx clasp create-deployment
   ```

3. Open the deployment URL and approve the permissions.

To enable AI analysis, add `OPENAI_API_KEY` under **Project Settings → Script Properties**, then turn AI on in the app's Settings. Entry text, including past entries, is then sent to OpenAI.
