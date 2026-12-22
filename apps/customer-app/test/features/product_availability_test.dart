import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/core/l10n.dart';
import 'package:lutiano_customer/data/models.dart';
import 'package:lutiano_customer/features/menu/product_screen.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:material_ui/material_ui.dart';

import '../support/fakes.dart';
import '../support/harness.dart';

/// A product the chosen sales point does not have leads to one that has it, and can never be added there.
void main() {
  const findIt = 'Find a sales point that has it';
  final akwa = {...salesPointJson, 'id': 'op2', 'name': 'Akwa Mobile'};
  final addToCart = find.textContaining('Add to Cart');

  /// Opens the croissant (its list says [listed]) at Bonanjo (unless [chosen] is false), where the server says [here];
  /// null when that check fails. [having] are the sales points that have it.
  Future<(AppState, FakeApi)> open(WidgetTester tester,
      {bool chosen = true,
      bool listed = true,
      bool? here,
      List<Object?>? having}) async {
    await tester.binding.setSurfaceSize(const Size(800, 1600));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final api = FakeApi({
      if (here != null)
        'GET /public/products/p2': (_) =>
            (200, {...croissant, 'available': here}),
      'GET /public/operations': (_) => (200, FakeApi.page(having ?? [akwa])),
      'GET /public/operations/op2': (_) => (200, akwa),
    });
    final state = AppState(api: api.client());
    if (chosen) state.selectSalesPoint(SalesPoint.fromJson(salesPointJson));
    await tester.pumpWidget(testApp(
        home: ProductScreen(
            item: MenuItem.fromJson({...croissant, 'available': listed})),
        state: state));
    await settle(tester);
    return (state, api);
  }

  Future<void> pickAkwa(WidgetTester tester) async {
    await tester.tap(find.text('Akwa Mobile'));
    await settle(tester);
    await tester.tap(find.text('Select this sales point'));
    await settle(tester);
  }

  testWidgets('an unavailable product leads to a sales point that has it',
      (tester) async {
    final (state, api) = await open(tester, listed: false, here: false);
    expect(addToCart, findsNothing);
    expect(find.byType(QuantityStepper), findsNothing);

    await tester.tap(find.text(findIt));
    await settle(tester);
    expect(find.text('Where to find Butter Croissant'), findsOneWidget);
    expect(
        api.uris
            .lastWhere((u) => u.path.endsWith('/public/operations'))
            .queryParameters['productId'],
        'p2');

    await pickAkwa(tester);
    expect(state.salesPoint?.id, 'op2');
    expect(state.cart.isEmpty, isTrue, reason: 'choosing does not add');
    expect(find.text(findIt), findsNothing);
    await tester.tap(addToCart);
    await settle(tester);
    expect(state.cart.count, 1);
    expect(state.cart.salesPointId, 'op2');
  });

  testWidgets('a product from a list that does not know is checked on opening',
      (tester) async {
    final (_, api) = await open(tester, here: false);
    expect(
        api.uris
            .firstWhere((u) => u.path.endsWith('/public/products/p2'))
            .queryParameters['operationId'],
        'op1');
    expect(addToCart, findsNothing);
    expect(find.text(findIt), findsOneWidget);
  });

  testWidgets('when the check fails, what the list said stands',
      (tester) async {
    await open(tester);
    expect(addToCart, findsOneWidget);
  });

  testWidgets(
      'adding with no sales point chosen offers only those that have it',
      (tester) async {
    final (state, api) = await open(tester, chosen: false);
    await tester.tap(addToCart);
    await settle(tester);
    expect(
        api.uris
            .lastWhere((u) => u.path.endsWith('/public/operations'))
            .queryParameters['productId'],
        'p2');
    await pickAkwa(tester);
    expect(state.cart.count, 1);
    expect(state.cart.salesPointId, 'op2');
  });

  testWidgets('it says so when no sales point has it', (tester) async {
    await open(tester, listed: false, here: false, having: []);
    await tester.tap(find.text(findIt));
    await settle(tester);
    const nowhere = 'No sales point has Butter Croissant right now';
    expect(find.text(nowhere), findsOneWidget);

    // with a filter on, others may still have it
    await tester.tap(find.text('Open now'));
    await settle(tester);
    expect(find.text(nowhere), findsNothing);
    expect(find.text('No sales points found'), findsOneWidget);
  });

  test('an empty list counts zero in French, where zero is singular', () {
    final fr = lookupAppLocalizations(const Locale('fr'));
    expect([fr.resultsCount(0), fr.resultsCount(1), fr.resultsCount(2)],
        ['0 résultat', '1 résultat', '2 résultats']);
  });
}
