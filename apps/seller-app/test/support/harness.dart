import 'package:intl/intl.dart';
import 'package:lutiano_seller/core/l10n.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

/// A MaterialApp for widget tests: English strings and the app's translation delegates, so `context.l10n` works.
/// [textScale] is the system text size (the accessibility tests use up to 2); [themeMode] picks light or dark.
Widget testApp(
    {required Widget home,
    double textScale = 1,
    ThemeMode themeMode = ThemeMode.light}) {
  Intl.defaultLocale = 'en';
  return MaterialApp(
    theme: AppTheme.light(),
    darkTheme: AppTheme.dark(),
    themeMode: themeMode,
    scrollBehavior: const AppScrollBehavior(),
    locale: const Locale('en'),
    localizationsDelegates: [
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
  );
}
