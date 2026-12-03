import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:lutiano_core/testing.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('a new order rings once, and its banner opens the order',
      (tester) async {
    final navigator = GlobalKey<NavigatorState>();
    final alerts = FakeForegroundAlerts();
    final opened = <String>[];
    await tester.pumpWidget(MaterialApp(
        navigatorKey: navigator, home: const Scaffold(body: SizedBox())));

    await alertOrder(
      alerts: alerts,
      navigator: navigator.currentState!,
      message: const PushMessage(
          title: 'New order',
          body: 'ORD-1 · 2 items',
          event: 'ORDER_PLACED',
          relatedType: 'customer_order',
          relatedId: 'order-1'),
      viewLabel: 'View order',
      onView: opened.add,
    );
    await tester.pump();

    expect(alerts.rings.single.relatedId, 'order-1');
    expect(find.text('New order'), findsOneWidget);
    await tester.tap(find.text('View order'));
    await tester.pump();
    expect(opened, ['order-1']);
    expect(find.text('New order'), findsNothing);
  });
}
