import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_seller/features/home/home_widgets.dart';
import 'package:lutiano_seller/state/app_settings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'support/harness.dart';

void main() {
  testWidgets('quick actions render in dark with readable text', (tester) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(testApp(
        themeMode: ThemeMode.dark,
        home: Scaffold(
            body: QuickActionGrid(actions: [
          QuickAction(Icons.receipt_outlined, 'Customer orders', () {},
              badge: 2),
          QuickAction(Icons.inventory_2_outlined, 'Inventory', () {}),
        ]))));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    await expectLater(tester, meetsGuideline(textContrastGuideline));
    handle.dispose();
  });

  test('the Appearance choice is kept on the phone and read back', () async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    final settings = AppSettings(prefs);
    expect(settings.themeMode, ThemeMode.system);
    await settings.setThemeMode(ThemeMode.dark);
    expect(settings.themeMode, ThemeMode.dark);
    expect(AppSettings(prefs).themeMode, ThemeMode.dark);
  });
}
