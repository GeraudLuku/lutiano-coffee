import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Pumps the gate around a plain child, the way the apps do through `MaterialApp.builder`.
Future<void> _pump(WidgetTester tester, UpdateController controller) {
  return tester.pumpWidget(MaterialApp(
    locale: const Locale('en'),
    supportedLocales: const [Locale('en'), Locale('fr')],
    localizationsDelegates: const [
      CoreLocalizations.delegate,
      ...GlobalMaterialLocalizations.delegates,
    ],
    theme: AppTheme.light(),
    builder: (context, child) => UpdateGate(controller: controller, child: child!),
    home: const Text('the app'),
  ));
}

void main() {
  final controller = UpdateController.instance;

  setUp(() {
    SharedPreferences.setMockInitialValues({});
    controller.configure(app: 'customer', appName: 'LUTIANO', defaultStoreUrl: 'https://play.google.com/store/apps/details?id=x');
  });

  testWidgets('a forced build replaces the app with the update screen', (tester) async {
    controller.setForTest(policy: const UpdatePolicy(minBuild: 50), build: 40);
    await _pump(tester, controller);

    expect(find.text('the app'), findsNothing);
    expect(find.text('Update now'), findsOneWidget);
    expect(find.text('Later'), findsNothing);
  });

  testWidgets('the back button cannot get past a forced update', (tester) async {
    controller.setForTest(policy: const UpdatePolicy(minBuild: 50), build: 40);
    await _pump(tester, controller);

    final observer = tester.state<State<UpdateGate>>(find.byType(UpdateGate)) as WidgetsBindingObserver;
    expect(await observer.didPopRoute(), isTrue);
    expect(find.text('Update now'), findsOneWidget);
  });

  testWidgets('a maintenance decision shows the screen with a check-again action and no store link', (tester) async {
    controller.setForTest(policy: const UpdatePolicy(killSwitch: true), build: 60);
    await _pump(tester, controller);

    expect(find.text('the app'), findsNothing);
    expect(find.text('Check again'), findsOneWidget);
    expect(find.text('Later'), findsNothing);
  });

  testWidgets('a soft decision shows a cancellable prompt over the app', (tester) async {
    controller.setForTest(policy: const UpdatePolicy(recommendedBuild: 60), build: 50);
    await _pump(tester, controller);

    expect(find.text('the app'), findsOneWidget);
    expect(find.text('Update now'), findsOneWidget);
    expect(find.text('Later'), findsOneWidget);
  });

  testWidgets('"Later" hides the soft prompt and remembers it', (tester) async {
    controller.setForTest(policy: const UpdatePolicy(recommendedBuild: 60), build: 50);
    await _pump(tester, controller);

    await tester.runAsync(() async {
      await tester.tap(find.text('Later'));
      await Future<void>.delayed(const Duration(milliseconds: 10));
    });
    await tester.pump();

    expect(find.text('Later'), findsNothing);
    expect(find.text('the app'), findsOneWidget);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getInt('update.soft.build'), 60);
  });

  testWidgets('an up-to-date build shows the app alone', (tester) async {
    controller.setForTest(policy: const UpdatePolicy(minBuild: 50, recommendedBuild: 60), build: 60);
    await _pump(tester, controller);

    expect(find.text('the app'), findsOneWidget);
    expect(find.text('Update now'), findsNothing);
  });
}
