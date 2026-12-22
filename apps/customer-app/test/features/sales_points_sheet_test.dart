import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/features/scan/sales_points_screen.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:material_ui/material_ui.dart';

import '../support/fakes.dart';
import '../support/harness.dart';

/// Choosing a sales point from the list folds the sheet and moves that point to the top of the list.
void main() {
  final first = {...salesPointJson, 'id': 'op1', 'name': 'Bonanjo Cafe'};
  final second = {...salesPointJson, 'id': 'op2', 'name': 'Akwa Mobile'};

  /// The map keeps loading tiles, so the screen never settles: pump by time instead.
  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> openList(WidgetTester tester) async {
    await tester.binding.setSurfaceSize(const Size(800, 1600));
    final api = FakeApi({
      'GET /public/operations': (_) => (200, FakeApi.page([first, second])),
    });
    final state = AppState(api: api.client());
    await tester
        .pumpWidget(testApp(home: const SalesPointsScreen(), state: state));
    await settle(tester);
  }

  double sheetTop(WidgetTester tester) =>
      tester.getTopLeft(find.byKey(const ValueKey('sales-sheet'))).dy;

  testWidgets('choosing a card folds the sheet', (tester) async {
    await openList(tester);
    final expandedTop = sheetTop(tester);
    await tester.tap(find.text('Akwa Mobile'));
    await settle(tester);
    expect(sheetTop(tester), greaterThan(expandedTop + 300));
  });

  testWidgets('the chosen card moves to the top of the list', (tester) async {
    await openList(tester);
    expect(tester.getTopLeft(find.text('Bonanjo Cafe')).dy,
        lessThan(tester.getTopLeft(find.text('Akwa Mobile')).dy));
    await tester.tap(find.text('Akwa Mobile'));
    await tester.pump(const Duration(milliseconds: 100));
    expect(tester.getTopLeft(find.text('Akwa Mobile')).dy,
        lessThan(tester.getTopLeft(find.text('Bonanjo Cafe')).dy));
  });
}
