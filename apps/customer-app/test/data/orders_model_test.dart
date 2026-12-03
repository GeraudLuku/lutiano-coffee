import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_customer/data/models/orders.dart';

void main() {
  // The order list sends items_preview as strings. Reading it as objects threw, and the orders list showed "Something went wrong".
  test('an order list item with items_preview strings parses', () {
    final order = Order.fromJson({
      'id': 'cf3e96b3',
      'reference': 'ORD-20261203-00001',
      'status': 'COLLECTED',
      'total_xaf': 2000,
      'operation_id': 'op',
      'operation_name': 'Akwa Mobile',
      'placed_at': '2026-12-03T17:19:03.000+00:00',
      'pickup_code': '9464',
      'items_preview': ['1× Espresso'],
    });
    expect(order.itemsPreview, ['1× Espresso']);
    expect(order.pickupCode, '9464');
  });
}
