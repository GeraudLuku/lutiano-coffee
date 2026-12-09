import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/features/menu/addon_list_row.dart';
import 'package:lutiano_customer/features/menu/product_screen.dart';
import 'package:lutiano_customer/state/app_state.dart';

import '../support/fakes.dart';
import '../support/harness.dart';

const _syrup = Addon(id: 'a1', name: 'Caramel Syrup', priceXaf: 300);

AppState _state(FakeApi api) {
  final state = AppState(api: api.client());
  state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
  return state;
}

void main() {
  testWidgets('a tap selects the add-on; the info button only opens details',
      (tester) async {
    var toggles = 0, infos = 0;
    await tester.pumpWidget(testApp(
      home: Scaffold(
        body: AddonListRow(
          addon: _syrup,
          selected: false,
          multiple: true,
          onToggle: () => toggles++,
          onInfo: () => infos++,
        ),
      ),
      state: _state(FakeApi({})),
    ));
    expect(find.text('Caramel Syrup'), findsOneWidget);
    expect(find.text('+300 XAF'), findsOneWidget);
    await tester.tap(find.text('Caramel Syrup'));
    expect(toggles, 1);
    expect(infos, 0);
    await tester.tap(find.byIcon(Icons.info_outline));
    expect(infos, 1);
    expect(toggles, 1);
  });

  testWidgets(
      'the details sheet lists the drinks that offer the add-on and removes it',
      (tester) async {
    final api = FakeApi({
      'GET /public/operations/op1/products': (_) =>
          (200, FakeApi.page([cappuccino, croissant])),
    });
    tester.view.physicalSize = const Size(800, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(testApp(
      home: const ProductScreen(
          item: MenuItem(
              id: 'p1',
              name: 'Cappuccino',
              category: 'Beverage',
              priceXaf: 1200,
              addons: [
            _syrup
          ],
              addonGroups: [
            AddonGroup(id: 'g1', name: 'Syrups', addons: [_syrup])
          ])),
      state: _state(api),
    ));
    await tester.pumpAndSettle();

    // select it from the tile
    await tester.tap(find.text('Caramel Syrup'));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.check_box), findsOneWidget);

    // open the details: only the drink that offers it is listed
    await tester.tap(find.byIcon(Icons.info_outline));
    await tester.pumpAndSettle();
    expect(find.text('AVAILABLE WITH'), findsOneWidget);
    expect(find.widgetWithText(Chip, 'Cappuccino'), findsOneWidget);
    expect(find.widgetWithText(Chip, 'Butter Croissant'), findsNothing);

    // removing from the sheet unselects the tile too
    await tester.tap(find.text('Remove from drink'));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.check_box), findsNothing);
  });
}
