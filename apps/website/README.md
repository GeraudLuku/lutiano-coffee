# LUTIANO website

The public website, `lutiano.com`, in French and English. It shows the live menu and sales points, presents the app, publishes the legal pages the app and the stores link to, and sends event requests to the admin portal's Support inbox.

Built with TanStack Start (React, server-rendered), TypeScript and Tailwind CSS.

## Run it

Needs [Bun](https://bun.sh) and Node.js 22 or later. Start the API first (see the root README).

```bash
bun install
LEGAL_READY=true bun run dev
```

| Command                                             | Does                                                                          |
| --------------------------------------------------- | ----------------------------------------------------------------------------- |
| `bun run typecheck`, `bun run lint`, `bun run test` | The checks to pass before a pull request                                      |
| `bun run build`                                     | Builds the server into `.output`; run it with `node .output/server/index.mjs` |
| `bun run format`                                    | Formats the code                                                              |

## Settings

Read by the server when it starts. All are optional on your computer; the Docker image refuses to start without the two API addresses.

| Variable                                      | Meaning                                                                 | Default                        |
| --------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------ |
| `API_URL`                                     | The API, as this server reaches it                                      | `http://localhost:8080/api/v1` |
| `PUBLIC_API_URL`                              | The API, as a visitor's browser reaches it (product photos)             | `API_URL`                      |
| `LEGAL_READY`                                 | `true` puts the terms, the privacy policy **and** the event form online | off                            |
| `HIDE_FROM_SEARCH`                            | `true` keeps the site out of Google; for test sites                     | off                            |
| `FACEBOOK_URL`, `INSTAGRAM_URL`, `TIKTOK_URL` | Links in the footer                                                     | none                           |

## Where things come from

| Content                                               | Where to change it                                                                |
| ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| Products, prices, photos, sales points, opening hours | Admin portal                                                                      |
| Phone, email, address                                 | Admin portal, business settings                                                   |
| Texts                                                 | `src/lib/translations/en.ts` and `fr.ts`                                          |
| Terms, privacy policy, account deletion               | `src/lib/translations/legal.ts`; date and company details in `src/lib/company.ts` |
| Licences                                              | `src/lib/licenses.ts`                                                             |

Answers from the API are kept for five minutes, so a change in the admin portal takes up to five minutes to show.

## Before `LEGAL_READY` is turned on

The event form collects personal data, so it goes online with the privacy policy. Complete `src/lib/company.ts` and have the texts reviewed by a lawyer; until every company detail is filled in, the two pages say they are a draft. Then add `/terms` and `/privacy` to `public/sitemap.xml`.
