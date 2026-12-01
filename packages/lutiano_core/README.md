# lutiano_core

`lutiano_core` is the code that the LUTIANO customer app and seller app share. A change here changes both apps, so run the tests of both after you change it.

## What it provides

- **Connection to the API.** Sends requests with the signed-in session, reads the API's replies and turns failures into messages a person can read. The session token is kept in the phone's secure storage.
- **Look and feel.** The LUTIANO theme, colours and brand mark, the currency and date formats, and the shared buttons, cards, status chips, filter bars and loading placeholders.
- **Forms and confirmations.** One bottom sheet for forms, confirmations, choices and actions, with red styling for destructive actions. The phone field checks Cameroonian mobile numbers and shows the +237 prefix.
- **Lists.** Lists that load a page at a time, with pull to refresh and an empty or error state.
- **Product images and photo picking.** Shows product photos with a placeholder, and lets the user take or choose a photo.
- **Printing and sharing.** Opens, prints or shares a PDF document such as a receipt or a report.
- **Notifications and crash reports.** Push notifications and crash reports through Firebase, once the Firebase configuration is added to the app.
- **Shared translations.** Messages used by both apps, in English and French, on top of each app's own strings.

## Project layout

```
packages/lutiano_core/
├── lib/
│   ├── lutiano_core.dart    the public entry point: what the apps import
│   ├── testing.dart         a fake API for widget tests in the apps
│   └── src/
│       ├── core/            API client, token storage, theme, formats, push, crash reports
│       ├── data/            JSON and paging helpers
│       ├── l10n/            shared English and French messages
│       ├── testing/         the fake API
│       └── widgets/         shared screen parts
├── test/                    tests for the API client, the sheets and the translations
└── assets/                  the LUTIANO bean image
```

## Testing

```bash
cd packages/lutiano_core
flutter test
```

After a change, also run `flutter test` in [`apps/customer-app`](../../apps/customer-app) and [`apps/seller-app`](../../apps/seller-app).
