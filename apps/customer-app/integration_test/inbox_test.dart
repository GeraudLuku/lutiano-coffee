import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'support/journey.dart';

/// A new customer opens the inbox, then writes to support (against a running local API). Writes data.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('inbox, then a support request', (tester) async {
    await openSignedUp(tester);
    await tester.tap(find.text('Home').last);
    await settle(tester);

    await tester.tap(find.byTooltip('Notifications'));
    await settle(tester);
    expect(find.text('Retry'), findsNothing);
    expect(find.text('Notifications'), findsWidgets);
    await tester.pageBack();
    await settle(tester);

    await tester.tap(find.text('Profile').last);
    await settle(tester);
    await tester.scrollUntilVisible(find.text('Help & Support'), 300,
        scrollable: find.byType(Scrollable).last);
    await tester.tap(find.text('Help & Support'));
    await settle(tester);
    await tester.tap(find.text('Contact Support'));
    await settle(tester);
    await tester.enterText(
        find.byType(EditableText).at(0), 'Question about my points');
    await tester.enterText(
        find.byType(EditableText).at(1), 'How long are my points valid?');
    await tester.tap(find.text('Send Request'));
    await settle(tester);
    expect(find.text('Support Request'), findsOneWidget);
    expect(find.text('The team has not replied yet. You will be notified.'),
        findsOneWidget);
  });
}
