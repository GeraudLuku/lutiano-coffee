# LUTIANO customer app

The LUTIANO customer app is where a customer orders coffee from a LUTIANO sales point, pays at the counter, and earns and spends loyalty points.

## What a customer can do

- **Get started without an account.** Browse the menu, add products to the cart and look at sales points before signing in. Signing in is asked for when it is needed, such as at checkout, for favourites or for the rewards and orders tabs.
- **Sign up and sign in.** With a phone number and password, or with Google. Sign in with Apple is offered on iPhones only. A new account confirms its phone number with a code sent by SMS. A forgotten password is reset with a code too.
- **Choose a sales point.** Scan the sales point's QR code or type its code, or browse all sales points. Each one shows its photo, address and whether it is open now, with its opening hours and the payment methods it accepts.
- **Order from the menu.** Products come in categories and sizes, with add-ons. Favourites are kept on the account. The cart belongs to one sales point and is kept on the phone between launches. Switching to another sales point asks first, because the cart would be emptied.
- **Check out.** The order can carry a note. Payment is in cash at the sales point, and mobile money is listed as coming soon. The loyalty card is one tap away at checkout.
- **Follow an order.** See each order's progress, cancel it, or buy the same items again.
- **Earn and spend points.** See the points balance and tier, show the loyalty QR card at the counter, and redeem rewards from the catalogue.
- **Notifications.** Order and reward updates arrive in the notifications list. Push notifications need the Firebase setup described below.
- **Get help.** Send a support request with a title and details, follow its replies, and read the help page.
- **Manage the profile.** Change the name, email and marketing consent, change the phone number with an SMS code, change the password, choose the language (English or French), read the terms, privacy policy and licences, sign out, or delete the account.

## Running the app

You need Flutter 3.27 or newer. The CI builds with Flutter 3.50.0.

```bash
cd apps/customer-app
flutter pub get
flutter run --dart-define=LUTIANO_API=http://10.0.2.2:8080/api/v1
```

`10.0.2.2` is the computer from the Android emulator. On the iOS simulator use `http://localhost:8080/api/v1`. The API has to be running for sign-in, the menu and orders to work. See the [root README](../../README.md) for starting the API and the local services.

### Settings

| Setting | What it changes | Default |
|---|---|---|
| `LUTIANO_API` | The API the app talks to | `http://10.0.2.2:8080/api/v1` |
| `LUTIANO_TERMS_URL`, `LUTIANO_PRIVACY_URL`, `LUTIANO_LICENSES_URL` | The pages opened from sign-up and the profile | Placeholder pages on lutiano.com |
| `LUTIANO_GOOGLE_CLIENT_ID` | The Google client id the API checks Google sign-in tokens against. Left empty, the app uses the Google setup of the platform | Empty |

Push notifications and crash reports switch on once the Firebase configuration file for the platform is added to the project. [`docs/release-checklist.md`](../../docs/release-checklist.md) has the steps.

## Project layout

```
apps/customer-app/
├── lib/
│   ├── main.dart            starts the app
│   ├── app.dart             the root screen: the welcome screen first, then the main tabs
│   ├── core/                settings (AppConfig) and the localisation helper
│   ├── data/                models and the repositories that call the API
│   ├── state/               session, cart and settings, shared through AppScope
│   ├── features/            one folder per part of the app: auth, cart, favourites,
│   │                        home, menu, notifications, orders, profile, rewards,
│   │                        scan, shell (the tabs), support, web (legal pages)
│   └── l10n/                English and French strings (ARB files)
├── test/                    unit and widget tests, with fakes in test/support
├── integration_test/        runs against a local API
├── android/ and ios/        the platform projects
└── pubspec.yaml
```

Screens that several apps need, such as the bottom sheets, the phone field, the theme and the API client, come from [`packages/lutiano_core`](../../packages/lutiano_core).

## Testing

```bash
cd apps/customer-app
flutter test                                  # unit and widget tests, no API needed
flutter test integration_test/walkthrough_test.dart -d <device-id> \
  --dart-define=LUTIANO_API=http://localhost:8080/api/v1
```

The integration tests run against a running API. The walkthrough signs up a new customer with the development code `123456`, browses the menu and adds a product to the cart. The other integration tests cover rewards and the support inbox.

## Builds

Pushes to `develop` that change the customer app, the shared package or the mobile workflow build an Android test APK and send it to Firebase App Distribution. See [`.github/workflows/mobile-distribution.yml`](../../.github/workflows/mobile-distribution.yml). Store releases follow [`docs/release-checklist.md`](../../docs/release-checklist.md). What is still open for the customer app, such as payment providers and store listings, is in [`docs/customer-app-requirements.md`](../../docs/customer-app-requirements.md).
