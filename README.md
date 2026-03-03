# Personal Schedule Site

Use this to allow others to view your availability.

## Quick Setup

1. Edit `app.js` and set:
  - `YOUR_NAME`
  - `CALENDAR_INPUTS` with your calendar IDs (or embed URLs)
  - `GOOGLE_API_KEY` with your restricted Google Calendar API key
  - `CALENDLY_URL` (optional)
  - any other values in the top `TEMPLATE SETTINGS` block
2. Make each calendar public as `See only free/busy (hide details)` if needed.
3. Open `index.html` locally or deploy to GitHub Pages.

## How To Get Calendar IDs Or Links

Use desktop Google Calendar (`calendar.google.com`) for easiest setup.

1. In the left sidebar, find a calendar under `My calendars` or `Other calendars`.
2. Hover it, click the three dots, then click `Settings and sharing`.
3. In `Access permissions for events`, make sure it is shareable publicly (or externally in your Workspace policy) as free/busy.
4. In `Integrate calendar`, copy the `Calendar ID`.
5. Paste that ID into `CALENDAR_INPUTS` in `app.js`.
6. Repeat for each calendar you want merged.

Notes:

- Recommended input format is calendar ID (for example: `abc123@group.calendar.google.com`).
- This template also accepts full embed URLs and extracts `src=...` automatically.
- If a calendar is not public/free-busy accessible, availability generation will fail for that calendar.

## How To Get A Google API Key

1. Open Google Cloud Console: `https://console.cloud.google.com/`
2. Create a project (or select an existing one).
3. Go to `APIs & Services -> Library`.
4. Search for `Google Calendar API` and click `Enable`.
5. Go to `APIs & Services -> Credentials`.
6. Click `Create credentials -> API key`.
7. Click the new key to edit restrictions:
  - Application restriction: `HTTP referrers (web sites)`
  - Add allowed referrers such as:
    - `https://YOUR_GITHUB_USERNAME.github.io*`
  - API restriction: `Restrict key` and select `Google Calendar API`.
8. Save and wait a few minutes for restrictions to propagate.
9. Paste the key into `GOOGLE_API_KEY` in `app.js`.

Important:

- If the API restriction dropdown is empty, enable `Google Calendar API` first, then refresh credentials page.
- GitHub Pages project sites need the repo path in referrer (for example `/calability/*`).

## Security And Privacy

- Never commit personal API keys to public repos.
- This is a client-side site, so the API key is visible in browser dev tools.
- Keep the key tightly restricted by:
  - HTTP referrer (localhost + your GitHub Pages URL)
  - API restriction (`Google Calendar API`)
- Only use calendars you are comfortable exposing as free/busy.

## Troubleshooting

- `400` or malformed embed URL:
  - Prefer calendar IDs in `CALENDAR_INPUTS` instead of raw embed HTML.
- `403` referer blocked:
  - Add the exact origin/path to API key HTTP referrers and include trailing `/*`.
- `These calendars could not be queried`:
  - Verify each calendar ID is correct and publicly accessible as free/busy.

## Authors

Made by [@aryan-cs](https://github.com/aryan-cs) and [GPT-5.3-Codex](https://openai.com/index/introducing-gpt-5-3-codex/).