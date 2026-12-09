import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/features/auth/auth_flow.dart';
import 'package:lutiano_customer/features/orders/checkout_screen.dart';
import 'package:lutiano_customer/features/shell/main_shell.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:lutiano_customer/state/cart_controller.dart';

import '../support/fakes.dart';
import '../support/harness.dart';

/// Without an account the customer can browse the app; the account tabs ask them to sign in.
void main() {
  testWidgets('a guest can browse, and Orders asks for sign-in',
      (tester) async {
    tester.view.physicalSize = const Size(800, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final api = FakeApi({
      'GET /public/categories': (_) => (200, FakeApi.page([])),
      'GET /public/products': (_) => (200, FakeApi.page([cappuccino])),
    });
    final state = AppState(api: api.client());
    await tester.pumpWidget(testApp(home: const MainShell(), state: state));
    await tester.pumpAndSettle();

    expect(state.signedIn, isFalse);
    expect(find.text('Welcome to LUTIANO'), findsOneWidget);

    await tester.tap(find.text('Orders'));
    await tester.pumpAndSettle();
    expect(find.text('Follow your orders'), findsOneWidget);
    expect(find.text('Create Account'), findsOneWidget);
  });

  testWidgets(
      'checkout asks a guest for a name and number before the order is placed',
      (tester) async {
    tester.view.physicalSize = const Size(800, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final state = AppState(api: FakeApi({}).client());
    state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
    final item = MenuItem.fromJson(cappuccino);
    state.cart
        .add(CartLine.of(item, size: item.sizes.last, addons: item.addons));
    await tester
        .pumpWidget(testApp(home: const CheckoutScreen(), state: state));
    await tester.pumpAndSettle();

    expect(find.text('Place Order'), findsNothing);
    // a guest gives a name and a number on the checkout page itself
    expect(find.byType(PhoneField), findsOneWidget);
    // nothing is sent until the name and the terms are given
    await tester.tap(find.text('Send code'));
    await tester.pumpAndSettle();
    expect(state.signedIn, isFalse);
    expect(state.cart.isEmpty, isFalse, reason: 'the cart waits for sign-in');
  });

  testWidgets('signing in from checkout returns the guest to checkout',
      (tester) async {
    final state = AppState(api: FakeApi({}).client());
    await tester.pumpWidget(testApp(home: const _Start(), state: state));
    await tester.tap(find.text('open checkout'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('sign in'));
    await tester.pumpAndSettle();
    expect(find.text('done signing in'), findsOneWidget);

    await tester.tap(find.text('done signing in'));
    await tester.pumpAndSettle();
    expect(state.signedIn, isTrue);
    expect(find.text('checkout page'), findsOneWidget,
        reason: 'back on checkout, not the menu');
    expect(find.text('done signing in'), findsNothing);
  });
}

/// A stand-in for the app's first screen, with checkout and sign-in routes as the real screens use them.
class _Start extends StatelessWidget {
  const _Start();

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Builder(
          builder: (context) => TextButton(
            child: const Text('open checkout'),
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(
              settings: const RouteSettings(name: checkoutRoute),
              builder: (_) => Scaffold(
                body: Builder(
                  builder: (ctx) => Column(children: [
                    const Text('checkout page'),
                    TextButton(
                      child: const Text('sign in'),
                      onPressed: () => Navigator.of(ctx).push(MaterialPageRoute(
                        builder: (_) => Scaffold(
                          body: Builder(
                            builder: (signIn) => TextButton(
                              child: const Text('done signing in'),
                              onPressed: () => continueAuth(
                                  signIn,
                                  SignedIn('token',
                                      Customer.fromJson(customerJson()))),
                            ),
                          ),
                        ),
                      )),
                    ),
                  ]),
                ),
              ),
            )),
          ),
        ),
      );
}
