import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/features/home/home_screen.dart';
import 'package:lutiano_customer/state/app_settings.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'support/fakes.dart';
import 'support/harness.dart';

FakeApi _menuApi() => FakeApi({
      'GET /public/categories': (_) => (
            200,
            FakeApi.page([
              {'id': 'c1', 'name': 'Coffee', 'image_url': null}
            ])
          ),
      'GET /public/products': (_) => (200, FakeApi.page([cappuccino])),
    });

void main() {
  testWidgets('home renders in dark with readable text', (tester) async {
    tester.view.physicalSize = const Size(800, 1800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(testApp(
        home: const HomeScreen(),
        state: AppState(api: _menuApi().client()),
        themeMode: ThemeMode.dark));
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
