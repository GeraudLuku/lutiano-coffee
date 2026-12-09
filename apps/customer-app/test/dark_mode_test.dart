import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/features/cart/cart_screen.dart';
import 'package:lutiano_customer/features/menu/menu_screen.dart';
import 'package:lutiano_customer/features/menu/product_screen.dart';
import 'package:lutiano_customer/features/orders/checkout_screen.dart';
import 'package:lutiano_customer/features/orders/order_detail_screen.dart';
import 'package:lutiano_customer/features/rewards/rewards_screen.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:lutiano_customer/state/cart_controller.dart';
import 'package:material_ui/material_ui.dart';

import 'support/fakes.dart';
import 'support/harness.dart';

const _orderJson = {
  'id': 'o1',
  'reference': 'ORD-20261118-00001',
  'status': 'PLACED',
  'total_xaf': 2300,
  'operation_id': 'op1',
  'operation_name': 'Bonanjo Cafe',
  'placed_at': '2026-11-18T10:00:00Z',
  'note': null,
  'reason': null,
  'sale_id': null,
  'lines': [
    {
      'product_name': 'Cappuccino',
      'quantity': 1,
      'unit_price_xaf': 2000,
      'addons_unit_xaf': 300,
      'addons': [
        {'addon_name': 'Caramel Syrup'}
      ]
    }
  ],
  'timeline': [
    {'status': 'PLACED', 'at': '2026-11-18T10:00:00Z'}
  ],
};

/// A signed-in customer at a sales point, with one cappuccino in the cart.
AppState _stateWithCart(FakeApi api) {
  final state = AppState(api: api.client());
  state.customer = Customer.fromJson(customerJson());
  state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
  final item = MenuItem.fromJson(cappuccino);
  state.cart.add(CartLine.of(item, size: item.sizes.last, addons: item.addons));
  return state;
}

/// Pumps [home] in the dark theme and checks it renders with readable text.
Future<void> _expectReadableInDark(
    WidgetTester tester, Widget home, AppState state) async {
  tester.view.physicalSize = const Size(800, 1800);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final handle = tester.ensureSemantics();
  await tester
      .pumpWidget(testApp(home: home, state: state, themeMode: ThemeMode.dark));
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
  await expectLater(tester, meetsGuideline(textContrastGuideline));
  handle.dispose();
}

void main() {
  testWidgets('the menu renders in dark with readable text', (tester) async {
    final api = FakeApi({
      'GET /public/categories': (_) => (
            200,
            FakeApi.page([
              {'id': 'c1', 'name': 'Beverage'}
            ])
          ),
      'GET /public/operations/op1/products': (_) => (
            200,
            FakeApi.page([
              cappuccino,
              {...croissant, 'available': false}
            ])
          ),
    });
    final state = AppState(api: api.client());
    state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
    await _expectReadableInDark(tester, const MenuScreen(), state);
  });

  testWidgets('a product renders in dark with readable text', (tester) async {
    final state = AppState(api: FakeApi({}).client());
    state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
    await _expectReadableInDark(
        tester, ProductScreen(item: MenuItem.fromJson(cappuccino)), state);
  });

  testWidgets('the cart renders in dark with readable text', (tester) async {
    await _expectReadableInDark(
        tester, const CartScreen(), _stateWithCart(FakeApi({})));
  });

  testWidgets('checkout renders in dark with readable text', (tester) async {
    await _expectReadableInDark(
        tester, const CheckoutScreen(), _stateWithCart(FakeApi({})));
  });

  testWidgets('an order renders in dark with readable text', (tester) async {
    final api = FakeApi({
      'GET /customer/orders/o1': (_) => (200, _orderJson),
    });
    await _expectReadableInDark(tester, const OrderDetailScreen(orderId: 'o1'),
        AppState(api: api.client()));
  });

  testWidgets('the rewards tab renders in dark with readable text',
      (tester) async {
    final api = FakeApi({
      'GET /customer/loyalty/overview': (_) => (
            200,
            {
              'programme_active': true,
              'points_balance': 1060,
              'tier': {
                'code': 'BRONZE',
                'name': 'Bronze',
                'color': '#B87333',
                'min_annual_spend_xaf': 0,
                'multiplier_pct': 100
              },
              'next_tier': null,
            }
          ),
    });
    await _expectReadableInDark(tester, const RewardsScreen(),
        AppState(api: api.client())..customer = null);
  });
}
