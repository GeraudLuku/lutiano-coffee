import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/app.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/features/auth/login_screen.dart';
import 'package:lutiano_customer/features/home/home_screen.dart';
import 'package:lutiano_customer/features/menu/search_screen.dart';
import 'package:lutiano_customer/features/profile/profile_widgets.dart';
import 'package:lutiano_customer/state/app_settings.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../support/fakes.dart';
import '../support/harness.dart';

/// Open, discover, shop: the introduction, code-first sign-in, guest hearts, search, the Home cards and the profile checklist.
void main() {
  Map<String, (int, Object?) Function(dynamic)> homeRoutes() => {
        'GET /public/categories': (_) => (200, FakeApi.page([])),
        'GET /public/products': (_) => (200, FakeApi.page([cappuccino])),
      };

  void tallScreen(WidgetTester tester) {
    tester.view.physicalSize = const Size(800, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
  }

  group('introduction', () {
    testWidgets(
        'a new phone starts on it, Skip opens Home, and it is not shown again',
        (tester) async {
      tallScreen(tester);
      SharedPreferences.setMockInitialValues({});
      final prefs = await SharedPreferences.getInstance();
      final api = FakeApi(homeRoutes());
      await tester.pumpWidget(CustomerApp(
          state: AppState(api: api.client(), settings: AppSettings(prefs))));
      await tester.pumpAndSettle();

      expect(find.text('Your favourite coffee, close by'), findsOneWidget);
      await tester.tap(find.text('Skip'));
      await tester.pumpAndSettle();
      expect(find.text('Welcome to LUTIANO'), findsOneWidget);
      expect(AppSettings(prefs).seenWelcome, isTrue);

      // the next launch goes straight to Home
      await tester.pumpWidget(CustomerApp(
          state: AppState(api: api.client(), settings: AppSettings(prefs))));
      await tester.pumpAndSettle();
      expect(find.text('Skip'), findsNothing);
      expect(find.text('Welcome to LUTIANO'), findsOneWidget);
    });

    testWidgets('Next walks the three slides and Start shopping opens Home',
        (tester) async {
      tallScreen(tester);
      SharedPreferences.setMockInitialValues({});
      final prefs = await SharedPreferences.getInstance();
      await tester.pumpWidget(CustomerApp(
          state: AppState(
              api: FakeApi(homeRoutes()).client(),
              settings: AppSettings(prefs))));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Next'));
      await tester.pumpAndSettle();
      expect(find.text('Order in a few taps'), findsOneWidget);
      await tester.tap(find.text('Next'));
      await tester.pumpAndSettle();
      expect(find.text('Rewarded every time'), findsOneWidget);
      expect(find.text('Skip'), findsNothing);

      await tester.tap(find.text('Start shopping'));
      await tester.pumpAndSettle();
      expect(find.text('Welcome to LUTIANO'), findsOneWidget);
    });
  });

  testWidgets('signing in sends a code by default', (tester) async {
    final api = FakeApi({
      'GET /customer/auth/providers': (_) =>
          (200, {'google': false, 'apple': false}),
      'POST /customer/auth/otp/request': (_) => (200, {'sent': true}),
    });
    await tester.pumpWidget(
        testApp(home: const LoginScreen(), state: AppState(api: api.client())));
    await tester.pumpAndSettle();

    expect(find.text('Use my password instead'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField).first, '677 11 22 33');
    await tester.tap(find.text('Send me a code'));
    await tester.pumpAndSettle();
    expect(api.calls, contains('POST /customer/auth/otp/request'));
    expect(find.text('Verify Your Phone'), findsOneWidget);
  });

  test('hearts given as a guest join the account at sign-in', () async {
    SharedPreferences.setMockInitialValues({});
    final settings = AppSettings(await SharedPreferences.getInstance());
    final api = FakeApi({
      'PUT /customer/favourites/p1': (_) => (200, <String, Object?>{}),
      'GET /customer/favourites': (_) => (200, FakeApi.page([])),
      'GET /customer/notifications/unread-count': (_) => (200, {'unread': 0}),
    });
    final state = AppState(api: api.client(), settings: settings);

    await state.toggleFavourite('p1');
    expect(state.isFavourite('p1'), isTrue);
    expect(api.calls.where((c) => c.startsWith('PUT')), isEmpty);

    await state
        .startSession(SignedIn('tok', Customer.fromJson(customerJson())));
    await pumpEventQueue();
    expect(api.calls, contains('PUT /customer/favourites/p1'));
    expect(settings.guestFavourites, isEmpty);
  });

  group('search', () {
    test('recent searches keep the newest six, without repeats', () async {
      final settings = AppSettings();
      for (final q in ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'B']) {
        await settings.rememberSearch(q);
      }
      expect(settings.recentSearches, ['B', 'g', 'f', 'e', 'd', 'c']);
    });

    testWidgets('a search shows the matching products and is remembered',
        (tester) async {
      final api = FakeApi(homeRoutes());
      final state = AppState(api: api.client());
      await tester
          .pumpWidget(testApp(home: const SearchScreen(), state: state));
      await tester.enterText(find.byType(TextField), 'cap');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await tester.pumpAndSettle();

      expect(find.text('Cappuccino'), findsOneWidget);
      expect(state.settings.recentSearches, ['cap']);
    });
  });

  group('Home cards', () {
    final order = {
      'id': 'o1',
      'reference': 'ORD-20261118-00001',
      'status': 'ACCEPTED',
      'total_xaf': 2300,
      'operation_id': 'op1',
      'operation_name': 'Bonanjo Cafe',
      'placed_at': '2026-11-18T10:00:00Z',
      'lines': <Object?>[],
      'timeline': <Object?>[],
    };

    testWidgets(
        'a signed-in customer sees the order in progress and the points',
        (tester) async {
      tallScreen(tester);
      final api = FakeApi({
        ...homeRoutes(),
        'GET /customer/orders': (_) => (200, FakeApi.page([order])),
        'GET /customer/loyalty/overview': (_) =>
            (200, {'programme_active': true, 'points_balance': 1060}),
      });
      final state = AppState(api: api.client())
        ..customer = Customer.fromJson(customerJson());
      await tester.pumpWidget(testApp(home: const HomeScreen(), state: state));
      await tester.pumpAndSettle();

      expect(find.text('Your order in progress'), findsOneWidget);
      expect(find.text('Your points'), findsOneWidget);
      expect(find.text('1060 pts'), findsOneWidget);
    });

    testWidgets('a guest sees neither card', (tester) async {
      tallScreen(tester);
      final api = FakeApi(homeRoutes());
      await tester.pumpWidget(testApp(
          home: const HomeScreen(), state: AppState(api: api.client())));
      await tester.pumpAndSettle();

      expect(find.text('Your order in progress'), findsNothing);
      expect(find.text('Your points'), findsNothing);
      expect(api.calls.any((c) => c.contains('/customer/')), isFalse);
    });
  });

  group('profile checklist', () {
    Future<void> show(WidgetTester tester, Map<String, Object?> json) =>
        tester.pumpWidget(testApp(
            home: Scaffold(
                body: ProfileCompletionCard(
                    customer: Customer.fromJson(json), onTap: () {})),
            state: AppState(api: FakeApi({}).client())));

    testWidgets('counts the phone and the name, and lists what is missing',
        (tester) async {
      await show(tester, customerJson());
      expect(find.text('Your profile is 40% complete'), findsOneWidget);
      expect(find.text('Birth date'), findsOneWidget);
    });

    testWidgets('is hidden once everything is filled in', (tester) async {
      await show(tester, {
        ...customerJson(),
        'email': 'ada@example.com',
        'image_url': 'media/customers/c1.jpg',
        'birth_date': '1990-05-02',
      });
      expect(find.textContaining('complete'), findsNothing);
    });
  });
}
