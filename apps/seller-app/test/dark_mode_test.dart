import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_seller/data/models.dart';
import 'package:lutiano_seller/features/inventory/stock_list_screen.dart';
import 'package:lutiano_seller/features/orders/customer_orders_screen.dart';
import 'package:lutiano_seller/features/profile/app_settings_screen.dart';
import 'package:lutiano_seller/features/sale/cart_screen.dart';
import 'package:lutiano_seller/features/shift/cash_shift_screen.dart';
import 'package:lutiano_seller/state/app_scope.dart';
import 'package:lutiano_seller/state/app_state.dart';
import 'package:material_ui/material_ui.dart';

import 'support/fake_api.dart';
import 'support/harness.dart';
import 'support/seller_fakes.dart';

Map<String, Object?> _order(String status) => {
      'id': 'o1',
      'reference': 'ORD-20261118-00001',
      'status': status,
      'total_xaf': 4200,
      'customer_name': 'Ada Lovelace',
      'operation_name': 'Bonapriso Cafe',
      'placed_at': '2026-11-18T10:00:00Z',
      'note': 'Less sugar',
      'lines': [
        {
          'product_name': 'Americano',
          'quantity': 2,
          'unit_price_xaf': 1800,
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

Map<String, Object?> _row(String name, String category) => {
      'product_id': name,
      'sku': name,
      'name': name,
      'category': category,
      'price_xaf': 2000,
      'low_stock_threshold': 5,
      'quantity': 10,
    };

AppState _signedIn(FakeApi api) => AppState(api: api.client())
  ..user = UserProfile(
      id: 'u1',
      email: 's@x',
      fullName: 'Sandra Eto',
      role: 'SELLER',
      sellerRole: 'MOBILE_BARISTA',
      operations: [operation])
  ..selectOperation(operation);

/// Pumps [home] in the dark theme with the seller's state in scope and checks it renders with readable text.
Future<void> _expectReadableInDark(
    WidgetTester tester, Widget home, AppState state) async {
  tester.view.physicalSize = const Size(800, 1400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final handle = tester.ensureSemantics();
  await tester.pumpWidget(AppScope(
      state: state,
      child: testApp(home: home, themeMode: ThemeMode.dark)));
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
  await expectLater(tester, meetsGuideline(textContrastGuideline));
  handle.dispose();
}

void main() {
  testWidgets('customer orders render in dark with readable text',
      (tester) async {
    final api = FakeApi({
      'GET /seller/orders': (_) => (200, FakeApi.page([_order('PLACED')])),
    });
    await _expectReadableInDark(
        tester, const CustomerOrdersScreen(), _signedIn(api));
  });

  testWidgets('stock renders in dark with readable text', (tester) async {
    final api = FakeApi({
      'GET /inventory': (_) => (
            200,
            {
              'items': [_row('Latte', 'Drinks')],
              'page': 1,
              'size': 20,
              'total': 1,
              'pages': 1,
              'summary': {
                'categories': ['Drinks']
              }
            }
          ),
    });
    await _expectReadableInDark(
        tester, const StockListScreen(), _signedIn(api));
  });

  testWidgets('the sale cart renders in dark with readable text',
      (tester) async {
    final state = _signedIn(FakeApi({}))..cart.bindTo('op1');
    state.cart.add(latte, available: 10);
    await _expectReadableInDark(tester, const CartScreen(), state);
  });

  testWidgets('the cash screen renders in dark with readable text',
      (tester) async {
    final api = FakeApi({
      'GET /shifts/open': (_) => (200, []),
      'GET /cash/shifts': (_) => (200, FakeApi.page([])),
      'GET /cash/remittances': (_) => (200, FakeApi.page([])),
    });
    await _expectReadableInDark(
        tester, const CashShiftScreen(), _signedIn(api));
  });

  testWidgets('the profile settings render in dark with readable text',
      (tester) async {
    await _expectReadableInDark(
        tester, const AppSettingsScreen(), _signedIn(FakeApi({})));
  });
}
