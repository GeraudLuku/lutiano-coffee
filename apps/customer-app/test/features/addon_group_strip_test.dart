import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/features/menu/addon_group_section.dart';
import 'package:lutiano_customer/features/menu/product_screen.dart';
import 'package:lutiano_customer/state/app_state.dart';

import '../support/fakes.dart';
import '../support/harness.dart';

const _whole = Addon(id: 'm1', name: 'Whole Milk', priceXaf: 0);
const _oat = Addon(id: 'm2', name: 'Oat Milk', priceXaf: 500);

List<Addon> _many(String prefix, int count) => [
      for (var i = 1; i <= count; i++)
        Addon(id: '$prefix$i', name: '$prefix $i', priceXaf: 100 * i),
    ];

MenuItem _latte(List<AddonGroup> groups) => MenuItem(
      id: 'p1',
      name: 'Latte',
      category: 'Beverage',
      priceXaf: 2000,
      addons: [for (final g in groups) ...g.addons],
      addonGroups: groups,
    );

final _threeGroups = [
  const AddonGroup(
      id: 'milk',
      name: 'Milk',
      minSelect: 1,
      maxSelect: 1,
      defaultAddonId: 'm1',
      addons: [_whole, _oat]),
  AddonGroup(id: 'syrups', name: 'Syrups', maxSelect: 3, addons: _many('s', 8)),
  AddonGroup(id: 'extras', name: 'Extras', addons: _many('x', 3)),
];

/// A phone-sized screen, so the page has to scroll to reach the later groups.
Future<void> _pump(WidgetTester tester, MenuItem item) async {
  tester.view.physicalSize = const Size(400, 700);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  final state = AppState(api: FakeApi({}).client());
  state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
  await tester.pumpWidget(testApp(
    home: ProductScreen(item: item),
    state: state,
  ));
  await tester.pumpAndSettle();
}

/// The page's own vertical scroll view. The strip's chips also sit in a horizontal scroll view, so match the direction.
final _pageScroll = find.byWidgetPredicate(
    (w) => w is SingleChildScrollView && w.scrollDirection == Axis.vertical);

Future<void> _scrollPage(WidgetTester tester, double dy) async {
  await tester.drag(_pageScroll, Offset(0, dy));
  await tester.pumpAndSettle();
}

bool _chipSelected(WidgetTester tester, String name) =>
    tester.widget<ChoiceChip>(find.widgetWithText(ChoiceChip, name)).selected;

const _groupNames = ['Milk', 'Syrups', 'Extras'];

List<String> _selectedNames(WidgetTester tester) => [
      for (final n in _groupNames)
        if (_chipSelected(tester, n)) n
    ];

/// The name of the group whose chip is highlighted.
String _activeName(WidgetTester tester) => _selectedNames(tester).single;

void main() {
  testWidgets(
      'the strip is hidden at the top and appears once the first group scrolls past',
      (tester) async {
    await _pump(tester, _latte(_threeGroups));
    expect(find.byType(ChoiceChip), findsNothing);

    await _scrollPage(tester, -500);
    expect(find.byType(ChoiceChip), findsNWidgets(3));
    expect(_selectedNames(tester), hasLength(1));
  });

  testWidgets('the highlight follows the group in view as the customer scrolls',
      (tester) async {
    await _pump(tester, _latte(_threeGroups));

    // scroll in small steps from the top and record each group the highlight lands on, in order
    final seen = <String>[];
    for (var i = 0; i < 40; i++) {
      await _scrollPage(tester, -50);
      if (find.byType(ChoiceChip).evaluate().isEmpty) continue;
      final active = _activeName(tester);
      if (seen.isEmpty || seen.last != active) seen.add(active);
    }
    // Milk is already off-screen when the strip appears, so Syrups is the first highlight
    expect(seen, ['Syrups', 'Extras']);
  });

  testWidgets(
      'the last group lights up before the customer reaches the bottom of the page',
      (tester) async {
    await _pump(tester, _latte(_threeGroups));
    await _scrollPage(tester, -500);
    final position = tester
        .state<ScrollableState>(
            find.descendant(of: _pageScroll, matching: find.byType(Scrollable)))
        .position;

    for (var i = 0; i < 40 && _activeName(tester) != 'Extras'; i++) {
      await _scrollPage(tester, -50);
    }
    expect(_activeName(tester), 'Extras');
    expect(position.pixels, lessThan(position.maxScrollExtent));
  });

  testWidgets('tapping a chip jumps to that group', (tester) async {
    await _pump(tester, _latte(_threeGroups));
    await _scrollPage(tester, -500);

    await tester.tap(find.widgetWithText(ChoiceChip, 'Syrups'));
    await tester.pumpAndSettle();
    expect(_chipSelected(tester, 'Syrups'), isTrue);
    // the Syrups heading now sits at the top of the page, just under the strip
    final top = tester.getTopLeft(find.byType(AddonGroupSection).at(1)).dy;
    expect(top, lessThan(130));
  });

  testWidgets(
      'tapping the last group highlights it, even when the page cannot scroll it to the top',
      (tester) async {
    await _pump(tester, _latte(_threeGroups));
    await _scrollPage(tester, -500);

    await tester.tap(find.widgetWithText(ChoiceChip, 'Extras'));
    await tester.pumpAndSettle();
    expect(_chipSelected(tester, 'Extras'), isTrue);
    expect(_chipSelected(tester, 'Syrups'), isFalse);
  });

  testWidgets('a product with one group never shows the strip', (tester) async {
    await _pump(
        tester,
        _latte([
          AddonGroup(id: 'syrups', name: 'Syrups', addons: _many('s', 8)),
        ]));
    await _scrollPage(tester, -500);
    expect(find.byType(ChoiceChip), findsNothing);
  });
}
