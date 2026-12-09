# LUTIANO seller app

The seller app is the point-of-sale and operations app for LUTIANO staff: fixed-point baristas, mobile baristas and market sales agents. It is where a seller opens the cash shift, sells, serves the orders placed in the customer app, keeps the stock in order and follows their own results.

## What a seller can do

- **Sign in.** With an email address and password. A forgotten password is reset with a code.
- **Choose the sales operation.** A seller assigned to several sales points picks the one they are working from. Changing it empties the current cart.
- **Start the day from Home.** Home shows today's sales, the number of orders, the commission earned and the points issued. A banner tells the seller when the cash shift is open too long.
- **Run the cash shift.** Open it with the opening float. During the shift, request cash for an expense, record cash handed to a manager or deposited at the bank, and recount the drawer. Close it with the counted cash; any difference needs a reason. The close screen warns about remittances the recipient has not confirmed yet.
- **Sell.** Build a sale from the products, with sizes and add-ons, and record it with the cash received; the change to give back is shown when the sale is complete. A customer can be added to the sale by scanning their loyalty QR code, so they earn points, and the completion screen shows the points earned.
- **Serve customer orders.** Orders placed in the customer app arrive here. The seller accepts one, marks it ready, hands it over (which records the cash sale at the price the customer saw), or declines it with a reason the customer will see.
- **Give rewards.** Scan a customer's loyalty QR code to see the reward they have, its discount and whether it needs stock, then give it. A reward that was already used or has expired is shown as such and cannot be given.
- **Manage stock.** See the stock at the sales point, confirm the quantities of an incoming delivery, and make a stock request to the warehouse. A new request can start from a previous one.
- **Follow results.** Earnings show the commission and points. Sales history lists past sales. Targets show progress for the day, week, month or a chosen period.
- **Notifications.** Alerts from the back office and about orders, with the option to mark them read or clear them.
- **Manage the profile.** Change the name, the phone number (confirmed with an SMS code) and the password, sign out of every device, and choose the language (English or French), the default sales operation, and the receipt and notification settings.

## Running the app

You need Flutter 3.27 or newer. The CI builds with Flutter 3.50.0.

```bash
cd apps/seller-app
flutter pub get
flutter run --dart-define=LUTIANO_API=http://10.0.2.2:8080/api/v1
```

`10.0.2.2` is the computer from the Android emulator. On the iOS simulator use `http://localhost:8080/api/v1`. The API has to be running; see the [root README](../../README.md) for starting it and the local services.

### Settings

| Setting | What it changes | Default |
|---|---|---|
| `LUTIANO_API` | The API the app talks to | `http://10.0.2.2:8080/api/v1` |

Push notifications switch on once the Firebase configuration file for Android is added to the project. [`docs/release-checklist.md`](../../docs/release-checklist.md) has the steps.

## Project layout

```
apps/seller-app/
├── lib/
│   ├── main.dart            starts the app
│   ├── app.dart             the root screen: sign-in, then the main tabs
│   ├── core/                settings (AppConfig) and the localisation helper
│   ├── data/                models and the repositories that call the API
│   ├── state/               session, cart and settings, shared through AppScope
│   ├── widgets/             charts, period and month pickers, status chips
│   ├── features/            one folder per part of the app: auth, customer, earnings,
│   │                        history, home, inventory, notifications, operation, orders,
│   │                        profile, requests, sale, shell (the tabs), shift, targets
│   └── l10n/                English and French strings (ARB files)
├── test/                    unit and widget tests, with fakes in test/support
├── integration_test/        runs against a local API
├── tool/make_brand_assets.py  redraws the app icons, splash images and logo
├── android/ and ios/       the platform projects
└── pubspec.yaml
```

Screens that the customer app also needs, such as the bottom sheets, the phone field, the theme and the API client, come from [`packages/lutiano_core`](../../packages/lutiano_core).

## Testing

```bash
cd apps/seller-app
flutter test                                  # unit and widget tests, no API needed
flutter test integration_test/walkthrough_test.dart -d <device-id> \
  --dart-define=LUTIANO_API=http://localhost:8080/api/v1
```

The integration tests run against a running API, and they use the seeded accounts in [`infrastructure/dev/README.md`](../../infrastructure/dev/README.md).

Two integration tests change the development database: `sale_flow_test` records a real cash sale, and `stock_request_test` creates a stock request. They run only when asked for, with `--dart-define=RUN_WRITE_TESTS=true`. The seeded seller needs an open cash shift and stock at their location for the sale test.

## Builds

Pushes to `develop` that change the seller app, the shared package or the mobile workflow build an Android test APK and send it to Firebase App Distribution. The workflow can also be started by hand to build one app or both. See [`.github/workflows/mobile-distribution.yml`](../../.github/workflows/mobile-distribution.yml). Store releases follow [`docs/release-checklist.md`](../../docs/release-checklist.md), and the plan and status of the app are in [`docs/seller-app-plan.md`](../../docs/seller-app-plan.md).
