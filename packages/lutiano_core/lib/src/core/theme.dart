import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'theme_tokens.dart';

export 'theme_tokens.dart';

/// The website's font for text. Headings use [HeadingStyle].
const _textFont = 'packages/lutiano_core/DM Sans';

/// Titles and names, in the website's heading font.
class HeadingStyle extends TextStyle {
  const HeadingStyle({super.fontSize, super.color, super.height})
      : super(
            fontFamily: 'packages/lutiano_core/Bricolage Grotesque',
            fontWeight: FontWeight.w800);
}

class AppTheme {
  AppTheme._();

  static ThemeData light() => _build(AppTokens.light, Brightness.light);

  static ThemeData dark() => _build(AppTokens.dark, Brightness.dark);

  static ThemeData _build(AppTokens t, Brightness brightness) {
    final radius = BorderRadius.circular(12);
    final isDark = brightness == Brightness.dark;
    final scheme = ColorScheme(
      brightness: brightness,
      primary: t.brand,
      onPrimary: t.onBrand,
      secondary: t.accent,
      onSecondary: t.onAccent,
      error: t.danger,
      onError: t.background,
      surface: t.surface,
      onSurface: t.ink,
    );
    return ThemeData(
      useMaterial3: true,
      fontFamily: _textFont,
      // the default letter spacing is made for Roboto
      typography: Typography.material2021(
          platform: defaultTargetPlatform,
          colorScheme: scheme,
          englishLike:
              Typography.englishLike2021.apply(letterSpacingFactor: 0)),
      colorScheme: scheme,
      extensions: [t],
      scaffoldBackgroundColor: t.background,
      appBarTheme: AppBarTheme(
        backgroundColor: t.surface,
        foregroundColor: t.ink,
        elevation: 0,
        centerTitle: true,
        systemOverlayStyle:
            isDark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
        titleTextStyle: HeadingStyle(color: t.ink, fontSize: 18),
      ),
      cardTheme: CardThemeData(
        color: t.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
            borderRadius: radius, side: BorderSide(color: t.line)),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: t.surface,
        surfaceTintColor: t.transparent,
        showDragHandle: true,
        shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: t.surface,
        surfaceTintColor: t.transparent,
        shape: RoundedRectangleBorder(borderRadius: radius),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: t.accent,
          foregroundColor: t.onAccent,
          minimumSize: const Size.fromHeight(52),
          textStyle: const TextStyle(
              fontFamily: _textFont, fontWeight: FontWeight.w800, fontSize: 16),
          shape: RoundedRectangleBorder(borderRadius: radius),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: t.brand,
          minimumSize: const Size.fromHeight(50),
          side: BorderSide(color: t.line),
          textStyle: const TextStyle(
              fontFamily: _textFont, fontWeight: FontWeight.w700),
          shape: RoundedRectangleBorder(borderRadius: radius),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: t.surface,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: OutlineInputBorder(
            borderRadius: radius, borderSide: BorderSide(color: t.line)),
        enabledBorder: OutlineInputBorder(
            borderRadius: radius, borderSide: BorderSide(color: t.line)),
        focusedBorder: OutlineInputBorder(
            borderRadius: radius,
            borderSide: BorderSide(color: t.accent, width: 2)),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: t.surface,
        indicatorColor: t.accentSoft,
        labelTextStyle: WidgetStateProperty.resolveWith((s) => TextStyle(
            fontFamily: _textFont,
            fontSize: 12,
            fontWeight: s.contains(WidgetState.selected)
                ? FontWeight.w700
                : FontWeight.w500,
            color: s.contains(WidgetState.selected) ? t.brand : t.muted)),
      ),
      snackBarTheme: SnackBarThemeData(
          behavior: SnackBarBehavior.floating,
          backgroundColor: t.toast,
          contentTextStyle: TextStyle(fontFamily: _textFont, color: t.onToast)),
    );
  }
}

/// The theme choice the user makes in the app, stored by name.
ThemeMode themeModeFromName(String? name) => switch (name) {
      'light' => ThemeMode.light,
      'dark' => ThemeMode.dark,
      _ => ThemeMode.system,
    };

String themeModeName(ThemeMode mode) => switch (mode) {
      ThemeMode.light => 'light',
      ThemeMode.dark => 'dark',
      ThemeMode.system => 'system',
    };
