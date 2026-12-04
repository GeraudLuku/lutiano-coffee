import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_seller/features/home/home_widgets.dart';
import 'package:material_ui/material_ui.dart';

import 'support/harness.dart';

Widget _actions() => QuickActionGrid(actions: [
      QuickAction(Icons.receipt_outlined, 'Customer orders', () {}, badge: 2),
      QuickAction(Icons.inventory_2_outlined, 'Inventory', () {}),
    ]);

void main() {
  testWidgets('quick actions meet the tap-target and label guidelines',
      (tester) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(testApp(home: Scaffold(body: _actions())));
    await tester.pumpAndSettle();
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
    handle.dispose();
  });

  testWidgets('a quick action is a named button with its count', (tester) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(testApp(home: Scaffold(body: _actions())));
    await tester.pumpAndSettle();
    final node = tester.getSemantics(find.bySemanticsLabel('Customer orders, 2'));
    expect(node.label, 'Customer orders, 2');
    expect(node.flagsCollection.isButton, isTrue);
    expect(node.getSemanticsData().hasAction(SemanticsAction.tap), isTrue);
    handle.dispose();
  });

  testWidgets('quick actions do not overflow at twice the text size',
      (tester) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
        testApp(home: Scaffold(body: _actions()), textScale: 2));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
