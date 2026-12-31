import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/lutiano_core.dart';

/// WCAG contrast ratio between two opaque colours.
double _contrast(Color a, Color b) {
  final la = a.computeLuminance(), lb = b.computeLuminance();
  final hi = la > lb ? la : lb, lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

void main() {
  test('both themes carry the same set of tokens', () {
    for (final theme in [AppTheme.light(), AppTheme.dark()]) {
      expect(theme.extension<AppTokens>(), isNotNull);
    }
    expect(AppTheme.light().brightness, Brightness.light);
    expect(AppTheme.dark().brightness, Brightness.dark);
  });

  test('the text the theme styles itself keeps the website fonts', () {
    const text = 'packages/lutiano_core/DM Sans';
    for (final theme in [AppTheme.light(), AppTheme.dark()]) {
      expect(theme.textTheme.bodyMedium?.fontFamily, text);
      expect(theme.filledButtonTheme.style?.textStyle?.resolve({})?.fontFamily,
          text);
      expect(
          theme.outlinedButtonTheme.style?.textStyle?.resolve({})?.fontFamily,
          text);
      expect(theme.navigationBarTheme.labelTextStyle?.resolve({})?.fontFamily,
          text);
      expect(theme.snackBarTheme.contentTextStyle?.fontFamily, text);
      expect(theme.appBarTheme.titleTextStyle?.fontFamily,
          const HeadingStyle().fontFamily);
    }
  });

  test('lerp moves each colour part of the way to the other theme', () {
    final mid = AppTokens.light.lerp(AppTokens.dark, 0.5);
    expect(mid.background,
        Color.lerp(AppTokens.light.background, AppTokens.dark.background, 0.5));
    expect(AppTokens.light.lerp(AppTokens.dark, 1).ink, AppTokens.dark.ink);
  });

  test(
      'text and status colours reach 4.5:1 on their backgrounds in both themes',
      () {
    for (final t in [AppTokens.light, AppTokens.dark]) {
      final pairs = {
        'ink on background': (t.ink, t.background),
        'muted on background': (t.muted, t.background),
        'muted on surface': (t.muted, t.surface),
        'ink on surface': (t.ink, t.surface),
        'onBrand on brand': (t.onBrand, t.brand),
        'onAccent on accent': (t.onAccent, t.accent),
        'success on surface': (t.success, t.surface),
        'danger on surface': (t.danger, t.surface),
        'warning on surface': (t.warning, t.surface),
        'info on surface': (t.info, t.surface),
        'highlight on surface': (t.highlight, t.surface),
      };
      pairs.forEach((name, pair) {
        expect(_contrast(pair.$1, pair.$2), greaterThanOrEqualTo(4.5),
            reason: name);
      });
    }
  });

  test('a status tone gives its text colour and its soft background', () {
    final tokens = AppTokens.light;
    final tone = tokens.tone(StatusTone.danger);
    expect(tone.foreground, tokens.danger);
    expect(tone.background, tokens.dangerSoft);
  });

  test('the stored theme choice maps to a ThemeMode and back', () {
    expect(themeModeFromName(null), ThemeMode.system);
    expect(themeModeFromName('dark'), ThemeMode.dark);
    expect(themeModeFromName('light'), ThemeMode.light);
    for (final mode in ThemeMode.values) {
      expect(themeModeFromName(themeModeName(mode)), mode);
    }
  });
}
