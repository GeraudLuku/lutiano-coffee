import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/testing.dart';
import 'package:lutiano_customer/app.dart';
import 'package:lutiano_customer/state/app_settings.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The brightness the app's theme gives the screen on show.
Brightness _shownBrightness(WidgetTester tester) =>
    Theme.of(tester.element(find.byType(Scaffold).first)).brightness;

void main() {
  testWidgets('choosing Dark in Appearance switches the whole app to dark',
      (tester) async {
    // past the introduction, which stays light on purpose (its pictures are drawn on cream)
    SharedPreferences.setMockInitialValues({'welcomed': true});
    final prefs = await SharedPreferences.getInstance();
    final state =
        AppState(api: FakeApi({}).client(), settings: AppSettings(prefs));
    await tester.pumpWidget(CustomerApp(state: state));
    await tester.pumpAndSettle();
    expect(_shownBrightness(tester), Brightness.light);

    await state.settings.setThemeMode(ThemeMode.dark);
    await tester.pumpAndSettle();
    expect(_shownBrightness(tester), Brightness.dark);
    expect(AppSettings(prefs).themeMode, ThemeMode.dark);
  });
}
