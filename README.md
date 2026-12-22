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

To ship later changes to the same web app address, save the deployment id (`bunx clasp deployments`) in a file named `.deployment-id`, which git ignores, then run `bun run deploy`.

## Enable AI analysis (optional)

AI analysis is off by default. When on, the text of your entries, including past ones, is sent to OpenAI. Pick one way to pay for it, then turn AI on in the app's **Settings**.

### Option A: your ChatGPT plan

Uses your ChatGPT plan allowance through [Sign in with ChatGPT](https://developers.openai.com/siwc) (OAuth 2.0 + PKCE). No API credits are billed. Apps Script is the gateway: it keeps the tokens in Script Properties, refreshes them and calls the Responses API. Tokens never reach the browser.

1. In **Settings → Connection to OpenAI**, choose **Connect ChatGPT**. The first sign-in registers Clearity with OpenAI, so there is no client to create and no client ID to copy. OpenAI issues the client ID during sign-in, and Clearity stores it for later sign-ins.
2. Sign in with ChatGPT and approve plan usage.
3. The browser then redirects to `http://127.0.0.1:1455/auth/callback` and the page fails to load. This is expected, because nothing listens there. Copy the full address and paste it into Settings, then choose **Finish connecting**.

Good to know:

- Go, Plus, Pro and Business plans can use this. On Plus, one five-hour window is shared by every app that uses your plan.
- OpenAI documents this for open-source and self-hosted apps. Paid or remotely hosted apps need its [interest form](https://openai.com/form/sign-in-with-chatgpt-interest/).
- While ChatGPT is connected, it is used instead of `OPENAI_API_KEY`. Billing never switches after an error. At the usage limit, analysis pauses and resumes later.
- The model is the first one listed for your account, preferring a "mini". Set `OPENAI_MODEL` to choose another.
- **Disconnect ChatGPT** in Settings revokes the refresh token and deletes the stored tokens.

### Option B: an API key

Paste the key in **Settings → API key** and choose **Save key**. It goes straight to your Apps Script project's Script Properties. It is never stored in the browser, shown again, or committed to git. Usage is billed to your OpenAI API account.

You can also add `OPENAI_API_KEY` by hand under **Project Settings → Script Properties**.
