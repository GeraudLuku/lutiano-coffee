import 'package:flutter_test/flutter_test.dart';
import 'package:intl/intl.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:lutiano_customer/core/l10n.dart';
import 'package:lutiano_customer/state/app_scope.dart';
import 'package:lutiano_customer/state/app_state.dart';
import 'package:material_ui/material_ui.dart';

/// A MaterialApp for widget tests: English strings and the app's translation delegates, with [state] in scope.
/// [textScale] is the system text size (1 is the default; the accessibility tests use up to 2).
/// [themeMode] picks the light or dark theme (the phone's setting by default is light here).
Widget testApp(
    {required Widget home,
    required AppState state,
    double textScale = 1,
    ThemeMode themeMode = ThemeMode.light}) {
  Intl.defaultLocale = 'en';
  return AppScope(
    state: state,
    child: MediaUrls(
      toUrl: state.api.mediaUrl,
      child: MaterialApp(
        theme: AppTheme.light(),
        darkTheme: AppTheme.dark(),
        themeMode: themeMode,
        scrollBehavior: const AppScrollBehavior(),
        locale: const Locale('en'),
        localizationsDelegates: const [
          AppLocalizations.delegate,
          CoreLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: TextScaler.linear(textScale)),
            child: child!),
        home: home,
      ),
    ),
  );
}

/// Lets a screen with the map catch up: the map keeps loading tiles, so it never settles; pump by time instead.
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}
