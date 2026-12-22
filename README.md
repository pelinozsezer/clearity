# Clearity

A private journal that helps you notice what repeats in your thoughts, emotions and habits. Each observation links back to the entries behind it, so you can check it yourself.

Clearity offers personal reflections. It is not a diagnosis or therapy tool.

## Screenshots

All screenshots use sample data.

### Overview

| Light | Dark |
| --- | --- |
| ![Overview in light mode](docs/overview-light.png) | ![Overview in dark mode](docs/overview-dark.png) |

### Journal

| Light | Dark |
| --- | --- |
| ![Journal history with search and filters in light mode](docs/journal-light.png) | ![Journal history with search and filters in dark mode](docs/journal-dark.png) |

### New entry

| Light | Dark |
| --- | --- |
| ![New journal entry form in light mode](docs/new-entry-light.png) | ![New journal entry form in dark mode](docs/new-entry-dark.png) |

### Profile

| Light | Dark |
| --- | --- |
| ![Profile page in light mode](docs/profile-light.png) | ![Profile page in dark mode](docs/profile-dark.png) |

### Settings

| Light | Dark |
| --- | --- |
| ![Settings page in light mode](docs/settings-light.png) | ![Settings page in dark mode](docs/settings-dark.png) |

## Features

- Write entries with a 1–5 mood score
- Search and filter past entries by words, mood and date
- See your mood over time
- Optional AI analysis of emotions and recurring themes (off by default), using your ChatGPT plan or an API key
- Light and dark mode

## Tech stack

React, TypeScript, Vite, Tailwind CSS, Recharts, Bun, Vitest, Google Apps Script, Google Sheets and OpenAI (Sign in with ChatGPT or an API key).

## Run locally

```bash
bun install
bun run dev
```

Local mode uses sample data kept in memory. Nothing is saved or sent anywhere, and the AI results shown are examples. In Settings, connecting ChatGPT or saving an API key only pretends to connect, so you can try the screens.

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

To ship later changes to the same web app address, save the deployment id in a file named `.deployment-id` (git ignores it), then run `bun run deploy`. Find the id with `bunx clasp deployments`.

## Enable AI analysis (optional)

AI analysis is off by default. When on, the text of your entries, including past ones, is sent to OpenAI. In the app, open **Settings → AI connection**, choose how to pay for it, then press **Turn AI on**. It will not turn on until ChatGPT is connected or an API key is saved.

### ChatGPT Plan

Uses your ChatGPT plan allowance through [Sign in with ChatGPT](https://developers.openai.com/siwc) (OAuth 2.0 + PKCE). No API credits are billed.

1. Select **ChatGPT Plan** and press **Connect ChatGPT**.
2. Press **Open sign-in page**, sign in, and approve plan usage. The first sign-in registers Clearity with OpenAI, so there is no client to create and no client ID to copy.
3. The browser then redirects to `http://127.0.0.1:1455/auth/callback` and the page fails to load. This is expected, because nothing listens there. Copy the full address, paste it into Settings, and press **Finish connecting**.

Good to know:

- Go, Plus, Pro and Business plans can use this. On Plus, one five-hour window is shared by every app that uses your plan.
- OpenAI documents this for open-source and self-hosted apps. Paid or remotely hosted apps need its [interest form](https://openai.com/form/sign-in-with-chatgpt-interest/).
- While ChatGPT is connected, it is used instead of an API key. Billing never switches after an error. At the usage limit, analysis pauses and resumes later.
- The model is the first one listed for your account, preferring a "mini". Set `OPENAI_MODEL` in Script Properties to choose another.
- **Disconnect** revokes the refresh token and deletes the stored tokens.

### API Key

Select **API Key**, paste a secret key from [platform.openai.com/api-keys](https://platform.openai.com/api-keys), and press **Save key**. Usage is billed to your OpenAI API account, so it needs credit there. A ChatGPT subscription does not include API credit.

You can also add `OPENAI_API_KEY` by hand under **Project Settings → Script Properties**.

### Where secrets are kept

The API key and the ChatGPT tokens live only in your Apps Script project's **Script Properties**, on Google's servers. They are never stored in the browser, shown again after saving, logged, or committed to git. Do not share edit access to the Apps Script project, because editors can read Script Properties.
