import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/features/menu/product_screen.dart';
import 'package:lutiano_customer/state/app_state.dart';

import '../support/fakes.dart';
import '../support/harness.dart';

const _caramel = Addon(id: 'a1', name: 'Caramel', priceXaf: 300);
const _vanilla = Addon(id: 'a2', name: 'Vanilla', priceXaf: 300);
const _hazelnut = Addon(id: 'a3', name: 'Hazelnut', priceXaf: 300);
const _whole = Addon(id: 'm1', name: 'Whole Milk', priceXaf: 0);
const _oat = Addon(id: 'm2', name: 'Oat Milk', priceXaf: 500);

MenuItem _drink(List<AddonGroup> groups) => MenuItem(
      id: 'p1',
      name: 'Latte',
      category: 'Beverage',
      priceXaf: 2000,
      addons: [
        for (final g in groups) ...g.addons,
      ],
      addonGroups: groups,
    );

Future<AppState> _pump(WidgetTester tester, MenuItem item) async {
  // tall enough that the tiles sit above the bottom bar, as on a phone
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  final state = AppState(api: FakeApi({}).client());
  state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
  await tester.pumpWidget(testApp(
    home: ProductScreen(item: item),
    state: state,
  ));
  await tester.pumpAndSettle();
  return state;
}

Finder get _addToCart => find.byType(FilledButton);

void main() {
  testWidgets('a single-choice group swaps the add-on when another is chosen',
      (tester) async {
    final state = await _pump(
        tester,
        _drink([
          const AddonGroup(
              id: 'g',
              name: 'Syrups',
              maxSelect: 1,
              addons: [_caramel, _vanilla]),
        ]));
    await tester.tap(find.text('Caramel'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Vanilla'));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.radio_button_checked), findsOneWidget);
    await tester.tap(_addToCart);
    await tester.pumpAndSettle();
    expect(state.cart.count, 1);
    expect(state.cart.lines.single.addons.map((a) => a.name), ['Vanilla']);
  });

  testWidgets('a group with a most-choices limit refuses one more',
      (tester) async {
    await _pump(
        tester,
        _drink([
          const AddonGroup(
              id: 'g',
              name: 'Syrups',
              maxSelect: 2,
              addons: [_caramel, _vanilla, _hazelnut]),
        ]));
    await tester.tap(find.text('Caramel'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Vanilla'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Hazelnut'));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.check_box), findsNWidgets(2));
    expect(find.text('Choose up to 2 in Syrups'), findsOneWidget);
  });

  testWidgets('a required group with no default blocks the cart and is shown',
      (tester) async {
    final state = await _pump(
        tester,
        _drink([
          const AddonGroup(
              id: 'milk',
              name: 'Milk',
              minSelect: 1,
              maxSelect: 1,
              addons: [_whole, _oat]),
        ]));
    await tester.tap(_addToCart);
    await tester.pumpAndSettle();
    expect(state.cart.count, 0,
        reason: 'nothing is added until a milk is chosen');
    expect(find.text('Choose an option in Milk'), findsOneWidget);
  });

  testWidgets('a free default is pre-selected and the drink can be added',
      (tester) async {
    final state = await _pump(
        tester,
        _drink([
          const AddonGroup(
              id: 'milk',
              name: 'Milk',
              minSelect: 1,
              maxSelect: 1,
              defaultAddonId: 'm1',
              addons: [_whole, _oat]),
        ]));
    expect(find.byIcon(Icons.radio_button_checked), findsOneWidget,
        reason: 'the default shows as chosen');
    await tester.tap(_addToCart);
    await tester.pumpAndSettle();
    expect(state.cart.count, 1);
    expect(state.cart.lines.single.addons.map((a) => a.name), ['Whole Milk']);
  });

  testWidgets(
      'choices in one group keep the others when the required guard fires',
      (tester) async {
    final state = await _pump(
        tester,
        _drink([
          const AddonGroup(
              id: 'milk',
              name: 'Milk',
              minSelect: 1,
              maxSelect: 1,
              addons: [_whole, _oat]),
          const AddonGroup(
              id: 'syrups', name: 'Syrups', addons: [_caramel, _vanilla]),
        ]));
    await tester.tap(find.text('Caramel'));
    await tester.pumpAndSettle();
    await tester.tap(_addToCart);
    await tester.pumpAndSettle();
    expect(state.cart.count, 0);
    expect(find.text('Choose an option in Milk'), findsOneWidget);
    expect(find.byIcon(Icons.check_box), findsOneWidget,
        reason: 'the caramel choice is kept');
  });

  testWidgets(
      'a required single-choice group keeps its choice when tapped again',
      (tester) async {
    await _pump(
        tester,
        _drink([
          const AddonGroup(
              id: 'milk',
              name: 'Milk',
              minSelect: 1,
              maxSelect: 1,
              defaultAddonId: 'm1',
              addons: [_whole, _oat]),
        ]));
    await tester.tap(find.text('Whole Milk'));
    await tester.pumpAndSettle();
    expect(find.byIcon(Icons.radio_button_checked), findsOneWidget);
  });
}
