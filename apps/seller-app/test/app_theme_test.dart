import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_seller/app.dart';
import 'package:lutiano_seller/state/app_settings.dart';
import 'package:lutiano_seller/state/app_state.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'support/fake_api.dart';

/// The brightness the app's theme gives the screen on show.
Brightness _shownBrightness(WidgetTester tester) =>
    Theme.of(tester.element(find.byType(Scaffold).first)).brightness;

void main() {
  testWidgets('choosing Dark in Settings switches the whole app to dark',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    final state =
        AppState(api: FakeApi({}).client(), settings: AppSettings(prefs));
    await tester.pumpWidget(SellerApp(state: state));
    await tester.pumpAndSettle();
    expect(_shownBrightness(tester), Brightness.light);

    await state.settings.setThemeMode(ThemeMode.dark);
    await tester.pumpAndSettle();
    expect(_shownBrightness(tester), Brightness.dark);
    expect(AppSettings(prefs).themeMode, ThemeMode.dark);
  });
}
