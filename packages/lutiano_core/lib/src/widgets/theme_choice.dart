import 'package:material_ui/material_ui.dart';

import '../l10n/core_l10n.dart';
import 'app_sheet.dart';

/// The Appearance choice: the phone's setting, Light or Dark. Returns null when dismissed.
Future<ThemeMode?> showThemeChoice(BuildContext context, ThemeMode current) {
  final l = context.coreL10n;
  return showChoiceSheet<ThemeMode>(context,
      title: l.themeTitle,
      icon: Icons.dark_mode_outlined,
      options: [
        for (final mode in ThemeMode.values)
          ChoiceOption(
              value: mode,
              title: themeModeLabel(context, mode),
              selected: mode == current),
      ]);
}

/// The name of a theme choice as shown in the app, such as "Dark".
String themeModeLabel(BuildContext context, ThemeMode mode) {
  final l = context.coreL10n;
  return switch (mode) {
    ThemeMode.system => l.themeSystem,
    ThemeMode.light => l.themeLight,
    ThemeMode.dark => l.themeDark,
  };
}
