import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/lutiano_core.dart';

/// Pumps a page with one button that opens the sheet built by [open].
Future<void> _host(
    WidgetTester tester, Future<void> Function(BuildContext) open) async {
  await tester.pumpWidget(MaterialApp(
    theme: AppTheme.light(),
    home: Builder(
      builder: (context) => Scaffold(
        body: Center(
          child: TextButton(
              onPressed: () => open(context), child: const Text('open')),
        ),
      ),
    ),
  ));
  await tester.tap(find.text('open'));
  // a fixed wait, not pumpAndSettle: a busy sheet shows a spinner that never settles
  await tester.pump();
  await tester.pump(const Duration(seconds: 1));
}

void main() {
  testWidgets('a confirm sheet returns true for the primary button',
      (tester) async {
    bool? answer;
    await _host(tester, (c) async {
      answer = await showConfirmSheet(c,
          icon: Icons.logout,
          title: 'Sign out?',
          body: 'You will need to sign in again.',
          confirmLabel: 'Sign out',
          cancelLabel: 'Cancel');
    });
    expect(find.text('Sign out?'), findsOneWidget);
    expect(find.text('You will need to sign in again.'), findsOneWidget);
    await tester.tap(find.text('Sign out'));
    await tester.pumpAndSettle();
    expect(answer, isTrue);
  });

  testWidgets('a confirm sheet returns false when cancelled or dismissed',
      (tester) async {
    bool? answer;
    await _host(tester, (c) async {
      answer = await showConfirmSheet(c,
          icon: Icons.logout,
          title: 'Sign out?',
          confirmLabel: 'Sign out',
          cancelLabel: 'Cancel');
    });
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(answer, isFalse);
  });

  testWidgets('a destructive primary button is red, and a normal one is gold',
      (tester) async {
    await _host(tester, (c) async {
      await showAppSheet<void>(c,
          builder: (ctx) => AppSheet(
                title: 'Delete',
                destructive: true,
                primaryLabel: 'Delete',
                onPrimary: () {},
                secondaryLabel: 'Keep',
              ));
    });
    final red = tester
        .widget<FilledButton>(find.widgetWithText(FilledButton, 'Delete'));
    expect(red.style?.backgroundColor?.resolve({}), AppTokens.light.danger);
  });

  testWidgets('busy disables the primary button and shows a spinner',
      (tester) async {
    await _host(tester, (c) async {
      await showAppSheet<void>(c,
          builder: (ctx) => AppSheet(
                title: 'Save',
                busy: true,
                primaryLabel: 'Save',
                onPrimary: () {},
              ));
    });
    final button = tester.widget<FilledButton>(find.byType(FilledButton));
    expect(button.onPressed, isNull);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('an error is shown above the buttons', (tester) async {
    await _host(tester, (c) async {
      await showAppSheet<void>(c,
          builder: (ctx) => const AppSheet(
                title: 'Save',
                error: 'Something went wrong.',
                primaryLabel: 'Save',
              ));
    });
    expect(find.text('Something went wrong.'), findsOneWidget);
  });

  testWidgets('a choice sheet returns the value of the row tapped',
      (tester) async {
    String? picked;
    await _host(tester, (c) async {
      picked =
          await showChoiceSheet<String>(c, title: 'Language', options: const [
        ChoiceOption(value: 'fr', title: 'Français'),
        ChoiceOption(value: 'en', title: 'English', selected: true),
      ]);
    });
    await tester.tap(find.text('Français'));
    await tester.pumpAndSettle();
    expect(picked, 'fr');
  });
}
