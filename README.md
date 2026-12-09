# ThaiNews Studio — Thai News Aggregator for Video Creators

A responsive Next.js + Tailwind CSS news aggregator that fetches Thai-language global and local news via RSS feeds, resolves Google News redirect URLs to their actual destination URLs, deduplicates headlines, caches results on the server, and provides one-click copy/tracking tools optimized for AI video content creation.

## Features

- **Thai-Language Sources**: Google News Thai, BBC Thai, VOA Thai, Thairath (News, Tech, Sport, Politics, Overseas), and Blognone.
- **Categories**: Trending, IT & Tech, Sports, Politics & World (plus All).
- **Video Creator Actions**:
  - **Read Original**: Opens the resolved destination URL in a new tab.
  - **Copy Link**: Copies the clean destination URL to clipboard with a `"Link copied!"` toast.
  - **Copy All**: Copies headline + summary + source + URL in one click.
  - **Mark as Used**: Saved in `localStorage` with a toggle to either **Dim** or **Hide** already-used articles.
- **Filtering**: Real-time keyword search and time filters (`All Time`, `Today`, `Last 24h`).
- **Backend Performance & Reliability**:
  - Server-side `/api/news` route avoids CORS issues.
  - Resolves Google News redirect URLs (`news.google.com/rss/articles/...`) to their actual publisher URLs.
  - Deduplicates identical and near-identical Thai headlines across sources.
  - 12-minute in-memory server cache (bypassed via the **Refresh** button / `?refresh=true`).
  - Resilient per-feed error handling (`Promise.allSettled` + timeouts).

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

To build and run for production:

```bash
npm run build
npm start
```
