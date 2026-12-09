import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_customer/features/scan/sales_point_card.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:lutiano_core/testing.dart';
import 'package:material_ui/material_ui.dart';

import '../support/harness.dart';

/// A sales point card shows its name, address and open status, the same way wherever it appears.
void main() {
  testWidgets('a sales point card shows its place and open status',
      (tester) async {
    await tester.pumpWidget(testApp(
        home: Scaffold(
          body: Column(children: [
            SalesPointCard(
                name: 'Bonapriso Cafe',
                place: 'Bonapriso, Douala',
                openNow: true,
                onTap: () {}),
            SalesPointCard(name: 'Akwa Mobile', openNow: false, onTap: () {}),
          ]),
        ),
        state: AppState(api: FakeApi({}).client())));
    await tester.pumpAndSettle();
    expect(find.text('Bonapriso Cafe'), findsOneWidget);
    expect(find.text('Bonapriso, Douala'), findsOneWidget);
    expect(find.text('Open now'), findsOneWidget);
    expect(find.text('Akwa Mobile'), findsOneWidget);
    expect(find.text('Closed now'), findsOneWidget);
  });
}
