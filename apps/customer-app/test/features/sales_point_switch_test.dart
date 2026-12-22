import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/features/menu/product_screen.dart';
import 'package:lutiano_customer/features/scan/sales_point_screen.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:lutiano_customer/state/cart_controller.dart';

import '../support/fakes.dart';
import '../support/harness.dart';

/// Opening another sales point with items in the cart asks before the cart is emptied.
void main() {
  Future<AppState> withCart(WidgetTester tester) async {
    await tester.binding.setSurfaceSize(const Size(800, 1600));
    final state = AppState(api: FakeApi({}).client());
    state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
    state.cart.add(CartLine(
        productId: 'p1',
        name: 'Cappuccino',
        baseXaf: 1200,
        addons: const [],
        quantity: 2));
    await tester.pumpWidget(testApp(
        home: SalesPointScreen(
            salesPointId: 'op2',
            preloaded: SalesPoint.fromJson(
                {...salesPointJson, 'id': 'op2', 'name': 'Akwa Mobile'})),
        state: state));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Order Here'));
    await tester.pumpAndSettle();
    return state;
  }

  testWidgets('keeping the current sales point keeps the cart', (tester) async {
    final state = await withCart(tester);
    expect(find.text('Change sales point?'), findsOneWidget);
    expect(find.textContaining('Bonanjo Cafe'), findsWidgets);
    await tester.tap(find.text('Keep Bonanjo Cafe'));
    await tester.pumpAndSettle();
    expect(state.cart.salesPointId, 'op1');
    expect(state.cart.count, 2);
  });

  testWidgets('changing the sales point empties the cart after confirmation',
      (tester) async {
    final state = await withCart(tester);
    await tester.tap(find.text('Change location'));
    await tester.pumpAndSettle();
    expect(state.cart.salesPointId, 'op2');
    expect(state.cart.isEmpty, isTrue);
  });

  testWidgets(
      'a cart kept from an earlier visit is not emptied silently when adding from a product',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(800, 1600));
    final akwa = {...salesPointJson, 'id': 'op2', 'name': 'Akwa Mobile'};
    final state = AppState(
        api: FakeApi({
      'GET /public/operations': (_) => (200, FakeApi.page([akwa])),
      'GET /public/operations/op2': (_) => (200, akwa),
    }).client());
    // the cart came back from storage, but the sales point could not be loaded (offline at start)
    state.cart.bindTo('op1', 'Bonanjo Cafe');
    state.cart.add(CartLine(
        productId: 'p1',
        name: 'Cappuccino',
        baseXaf: 1200,
        addons: const [],
        quantity: 2));
    await tester.pumpWidget(testApp(
        home: ProductScreen(item: MenuItem.fromJson(croissant)), state: state));
    await tester.pumpAndSettle();

    await tester.tap(find.byType(FilledButton));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Akwa Mobile'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Select this sales point'));
    await tester.pumpAndSettle();

    expect(find.text('Change sales point?'), findsOneWidget);
    await tester.tap(find.text('Keep Bonanjo Cafe'));
    await tester.pumpAndSettle();
    expect(state.cart.salesPointId, 'op1');
    expect(state.cart.count, 2, reason: 'nothing was added or lost');
  });

  testWidgets(
      'while picking a sales point, its products do not open and the store is the only action',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(800, 1600));
    final akwa = {...salesPointJson, 'id': 'op2', 'name': 'Akwa Mobile'};
    final state = AppState(
        api: FakeApi({
      'GET /public/operations/op2/products': (_) =>
          (200, FakeApi.page([croissant])),
    }).client());
    await tester.pumpWidget(testApp(
        home: SalesPointScreen(
            salesPointId: 'op2',
            preloaded: SalesPoint.fromJson(akwa),
            pick: true),
        state: state));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Butter Croissant'));
    await tester.pumpAndSettle();
    expect(find.byType(ProductScreen), findsNothing);
    expect(find.text('Select this sales point'), findsOneWidget);
  });
}
