import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_customer/app.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:material_ui/material_ui.dart';

/// Waits for the screen to settle, giving the local API time to answer.
Future<void> settle(WidgetTester tester) => tester.pumpAndSettle(
    const Duration(seconds: 1),
    EnginePhase.sendSemanticsUpdate,
    const Duration(seconds: 30));

/// Opens the app in English and signs a new customer up (dev code 123456), so a test needs no account of its own. Ends on Profile.
Future<AppState> openSignedUp(WidgetTester tester) async {
  tester.platformDispatcher.localesTestValue = const [Locale('en', 'US')];
  addTearDown(tester.platformDispatcher.clearLocalesTestValue);
  final state = AppState();
  await tester.pumpWidget(CustomerApp(state: state));
  await tester.pumpAndSettle();

  // a new phone shows the introduction first; one that saw it opens on Home
  if (find.text('Skip').evaluate().isNotEmpty) {
    await tester.tap(find.text('Skip'));
    await settle(tester);
  }
  await tester.tap(find.text('Profile'));
  await settle(tester);
  await tester.tap(find.text('Create Account'));
  await settle(tester);

  final phone =
      '6${(DateTime.now().millisecondsSinceEpoch % 100000000).toString().padLeft(8, '0')}';
  await tester.enterText(find.byType(EditableText).at(0), 'Test Customer');
  await tester.enterText(find.byType(EditableText).at(1), phone);
  await tester.ensureVisible(find.byType(Checkbox));
  await tester.tap(find.byType(Checkbox));
  await tester.pump();
  await tester.ensureVisible(find.text('Create Account'));
  await tester.tap(find.text('Create Account'));
  await settle(tester);

  expect(find.text('Verify Your Phone'), findsOneWidget);
  // the last digit sends the code
  await tester.enterText(find.byType(EditableText).first, '123456');
  await settle(tester);
  expect(state.signedIn, isTrue);
  return state;
}
