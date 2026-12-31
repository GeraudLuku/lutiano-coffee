# LUTIANO website: guidelines

See `README.md` for the commands, settings and where content comes from.

- **Data:** only `src/lib/api.server.ts` calls the API, and pages reach it through `src/lib/site.functions.ts`. The browser never calls the API. Don't add sample data: a list the API can't give shows a message and a retry.
- **Texts:** every visible text is in both `translations/en.ts` and `fr.ts`. The server picks the language; use `useI18n()`.
- **Event requests:** both entry pages share `components/site/event-form.tsx`; its rules are in `lib/request-rules.ts` and match the API's. A request is never presented as a booking, and success is shown only with the API's reference.
- **Claims:** say only what the app and the service really do. No invented people, reviews, figures or dates.
- **Legal pages:** keep them true to what the app and API collect and delete.
- **Pages:** one file per page in `src/routes`; add public ones to `public/sitemap.xml`. `routeTree.gen.ts` is generated.
- **Media:** in `public/images`, compressed. Reference them through `lib/assets.ts`.
- Run the type check, lint, tests and build before calling a change complete.
