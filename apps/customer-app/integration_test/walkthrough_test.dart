import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:lutiano_customer/features/menu/menu_widgets.dart';
import 'package:lutiano_customer/features/scan/sales_point_card.dart';

import 'support/journey.dart';

/// A new customer signs up (dev code 123456), browses the menu and puts a product in the cart, against a running local API.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('sign up, browse the menu, add to the cart', (tester) async {
    await openSignedUp(tester);
    await tester.tap(find.text('Home').last);
    await settle(tester);
    expect(find.textContaining('Hello, Test'), findsOneWidget);

    await tester.tap(find.text('Menu').last);
    await settle(tester);
    expect(find.text('Retry'), findsNothing);
    await tester.tap(find.byType(MenuRow).first);
    await settle(tester);
    expect(find.textContaining('Add to Cart'), findsOneWidget);

    // no sales point yet: add to cart offers those that have it
    await tester.tap(find.textContaining('Add to Cart'));
    await settle(tester);
    expect(find.text('Sales Points'), findsOneWidget);
    await tester.tap(find.byType(SalesPointCard).first);
    await settle(tester);
    await tester.tap(find.text('Select this sales point'));
    await settle(tester);
    expect(find.textContaining('was added to your cart'), findsOneWidget);
    await tester.tap(find.textContaining('View cart'));
    await settle(tester);

    // checkout in cash and place the order
    await tester.tap(find.text('Proceed to Checkout'));
    await settle(tester);
    await tester.tap(find.text('Place Order'));
    await settle(tester);
    expect(find.text('Order Placed!'), findsOneWidget);
    await tester.tap(find.text('View Order Details'));
    await settle(tester);
    expect(find.text('Order Details'), findsOneWidget);
    expect(find.text('Your order has been received.'), findsOneWidget);
  });
}
