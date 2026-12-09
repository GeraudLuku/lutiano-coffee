import 'package:material_ui/material_ui.dart';

/// Every colour the apps use, for one brightness. Views read these through
/// `context.tokens`; the palette itself lives only in this file and `theme.dart`.
@immutable
class AppTokens extends ThemeExtension<AppTokens> {
  const AppTokens({
    required this.background,
    required this.surface,
    required this.surfaceMuted,
    required this.line,
    required this.ink,
    required this.muted,
    required this.brand,
    required this.brandDeep,
    required this.onBrand,
    required this.onBrandMuted,
    required this.toast,
    required this.onToast,
    required this.accent,
    required this.accentSoft,
    required this.onAccent,
    required this.success,
    required this.successSoft,
    required this.danger,
    required this.dangerSoft,
    required this.warning,
    required this.warningSoft,
    required this.info,
    required this.infoSoft,
    required this.highlight,
    required this.highlightSoft,
    required this.onImage,
    required this.imageScrimTop,
    required this.imageScrimBottom,
    required this.qrBackground,
    required this.scannerBackground,
    required this.chartBar,
    required this.chartHighlight,
    required this.flagGreen,
    required this.flagRed,
    required this.flagYellow,
    required this.transparent,
  });

  /// The website palette in light mode.
  static const light = AppTokens(
    background: Color(0xFFFBF9F3),
    surface: Color(0xFFFFFFFF),
    surfaceMuted: Color(0xFFF3E7CE),
    line: Color(0xFFE1D6C2),
    ink: Color(0xFF171717),
    muted: Color(0xFF4D4D4D),
    brand: Color(0xFF171717),
    brandDeep: Color(0xFF0A0A0A),
    onBrand: Color(0xFFFBF9F3),
    onBrandMuted: Color(0xB3FBF9F3),
    toast: Color(0xFF171717),
    onToast: Color(0xFFFBF9F3),
    accent: Color(0xFFF4C929),
    accentSoft: Color(0xFFFCEFC0),
    onAccent: Color(0xFF171717),
    success: Color(0xFF2F7A36),
    successSoft: Color(0xFFE3F2E4),
    danger: Color(0xFFE7000B),
    dangerSoft: Color(0xFFFDE8E8),
    warning: Color(0xFF9A5B22),
    warningSoft: Color(0xFFFFF1D6),
    info: Color(0xFF1F4FD1),
    infoSoft: Color(0xFFE3EBFF),
    highlight: Color(0xFF6B2FA3),
    highlightSoft: Color(0xFFF0E6FB),
    onImage: Color(0xFFFFFFFF),
    imageScrimTop: Color(0x66171717),
    imageScrimBottom: Color(0xF2171717),
    qrBackground: Color(0xFFFFFFFF),
    scannerBackground: Color(0xFF000000),
    chartBar: Color(0xFFF1D27A),
    chartHighlight: Color(0xFFF4C929),
    flagGreen: Color(0xFF007A5E),
    flagRed: Color(0xFFCE1126),
    flagYellow: Color(0xFFFCD116),
    transparent: Color(0x00000000),
  );

  /// The website's dark bands: ink, cream text and yellow highlights.
  static const dark = AppTokens(
    background: Color(0xFF171717),
    surface: Color(0xFF212121),
    surfaceMuted: Color(0xFF2E2E2E),
    line: Color(0xFF3A3A3A),
    ink: Color(0xFFFBF9F3),
    muted: Color(0xFFC9BFAE),
    brand: Color(0xFFF4C929),
    brandDeep: Color(0xFFF4C929),
    onBrand: Color(0xFF171717),
    onBrandMuted: Color(0xB3171717),
    toast: Color(0xFF0D0D0D),
    onToast: Color(0xFFFBF9F3),
    accent: Color(0xFFF4C929),
    accentSoft: Color(0xFF3A3112),
    onAccent: Color(0xFF171717),
    success: Color(0xFF6CC072),
    successSoft: Color(0xFF1E3A22),
    danger: Color(0xFFFF6B6B),
    dangerSoft: Color(0xFF4A2222),
    warning: Color(0xFFE0A872),
    warningSoft: Color(0xFF3F2F1C),
    info: Color(0xFF8FAEFF),
    infoSoft: Color(0xFF1E2A4A),
    highlight: Color(0xFFC9A2F0),
    highlightSoft: Color(0xFF33243F),
    onImage: Color(0xFFFFFFFF),
    imageScrimTop: Color(0x66171717),
    imageScrimBottom: Color(0xF2171717),
    qrBackground: Color(0xFFFFFFFF),
    scannerBackground: Color(0xFF000000),
    chartBar: Color(0xFF8A7A4A),
    chartHighlight: Color(0xFFF4C929),
    flagGreen: Color(0xFF007A5E),
    flagRed: Color(0xFFCE1126),
    flagYellow: Color(0xFFFCD116),
    transparent: Color(0x00000000),
  );

  final Color background;
  final Color surface;
  final Color surfaceMuted;
  final Color line;
  final Color ink;
  final Color muted;
  final Color brand;
  final Color brandDeep;
  final Color onBrand;
  final Color onBrandMuted;
  /// The feedback toast: ink in light mode, a deeper black than the page in dark mode.
  final Color toast;
  final Color onToast;
  final Color accent;
  final Color accentSoft;
  final Color onAccent;
  final Color success;
  final Color successSoft;
  final Color danger;
  final Color dangerSoft;
  final Color warning;
  final Color warningSoft;
  final Color info;
  final Color infoSoft;
  final Color highlight;
  final Color highlightSoft;
  final Color onImage;
  final Color imageScrimTop;
  final Color imageScrimBottom;
  final Color qrBackground;
  final Color scannerBackground;
  final Color chartBar;
  final Color chartHighlight;
  final Color flagGreen;
  final Color flagRed;
  final Color flagYellow;
  final Color transparent;

  /// A colour the server sends as an RGB number, such as a sales tier's colour.
  static Color fromRgb(int rgb) => Color(0xFF000000 | rgb);

  /// The foreground and soft background of a status, for text and chips.
  ({Color foreground, Color background}) tone(StatusTone tone) {
    return switch (tone) {
      StatusTone.neutral => (foreground: muted, background: surfaceMuted),
      StatusTone.success => (foreground: success, background: successSoft),
      StatusTone.danger => (foreground: danger, background: dangerSoft),
      StatusTone.warning => (foreground: warning, background: warningSoft),
      StatusTone.info => (foreground: info, background: infoSoft),
      StatusTone.highlight => (foreground: highlight, background: highlightSoft),
      StatusTone.accent => (foreground: ink, background: accentSoft),
    };
  }

  @override
  AppTokens copyWith({
    Color? background,
    Color? surface,
    Color? surfaceMuted,
    Color? line,
    Color? ink,
    Color? muted,
    Color? brand,
    Color? brandDeep,
    Color? onBrand,
    Color? onBrandMuted,
    Color? toast,
    Color? onToast,
    Color? accent,
    Color? accentSoft,
    Color? onAccent,
    Color? success,
    Color? successSoft,
    Color? danger,
    Color? dangerSoft,
    Color? warning,
    Color? warningSoft,
    Color? info,
    Color? infoSoft,
    Color? highlight,
    Color? highlightSoft,
    Color? onImage,
    Color? imageScrimTop,
    Color? imageScrimBottom,
    Color? qrBackground,
    Color? scannerBackground,
    Color? chartBar,
    Color? chartHighlight,
    Color? flagGreen,
    Color? flagRed,
    Color? flagYellow,
    Color? transparent,
  }) {
    return AppTokens(
      background: background ?? this.background,
      surface: surface ?? this.surface,
      surfaceMuted: surfaceMuted ?? this.surfaceMuted,
      line: line ?? this.line,
      ink: ink ?? this.ink,
      muted: muted ?? this.muted,
      brand: brand ?? this.brand,
      brandDeep: brandDeep ?? this.brandDeep,
      onBrand: onBrand ?? this.onBrand,
      onBrandMuted: onBrandMuted ?? this.onBrandMuted,
      toast: toast ?? this.toast,
      onToast: onToast ?? this.onToast,
      accent: accent ?? this.accent,
      accentSoft: accentSoft ?? this.accentSoft,
      onAccent: onAccent ?? this.onAccent,
      success: success ?? this.success,
      successSoft: successSoft ?? this.successSoft,
      danger: danger ?? this.danger,
      dangerSoft: dangerSoft ?? this.dangerSoft,
      warning: warning ?? this.warning,
      warningSoft: warningSoft ?? this.warningSoft,
      info: info ?? this.info,
      infoSoft: infoSoft ?? this.infoSoft,
      highlight: highlight ?? this.highlight,
      highlightSoft: highlightSoft ?? this.highlightSoft,
      onImage: onImage ?? this.onImage,
      imageScrimTop: imageScrimTop ?? this.imageScrimTop,
      imageScrimBottom: imageScrimBottom ?? this.imageScrimBottom,
      qrBackground: qrBackground ?? this.qrBackground,
      scannerBackground: scannerBackground ?? this.scannerBackground,
      chartBar: chartBar ?? this.chartBar,
      chartHighlight: chartHighlight ?? this.chartHighlight,
      flagGreen: flagGreen ?? this.flagGreen,
      flagRed: flagRed ?? this.flagRed,
      flagYellow: flagYellow ?? this.flagYellow,
      transparent: transparent ?? this.transparent,
    );
  }

  @override
  AppTokens lerp(covariant ThemeExtension<AppTokens>? other, double t) {
    if (other is! AppTokens) return this;
    return AppTokens(
      background: Color.lerp(background, other.background, t)!,
      surface: Color.lerp(surface, other.surface, t)!,
      surfaceMuted: Color.lerp(surfaceMuted, other.surfaceMuted, t)!,
      line: Color.lerp(line, other.line, t)!,
      ink: Color.lerp(ink, other.ink, t)!,
      muted: Color.lerp(muted, other.muted, t)!,
      brand: Color.lerp(brand, other.brand, t)!,
      brandDeep: Color.lerp(brandDeep, other.brandDeep, t)!,
      onBrand: Color.lerp(onBrand, other.onBrand, t)!,
      onBrandMuted: Color.lerp(onBrandMuted, other.onBrandMuted, t)!,
      toast: Color.lerp(toast, other.toast, t)!,
      onToast: Color.lerp(onToast, other.onToast, t)!,
      accent: Color.lerp(accent, other.accent, t)!,
      accentSoft: Color.lerp(accentSoft, other.accentSoft, t)!,
      onAccent: Color.lerp(onAccent, other.onAccent, t)!,
      success: Color.lerp(success, other.success, t)!,
      successSoft: Color.lerp(successSoft, other.successSoft, t)!,
      danger: Color.lerp(danger, other.danger, t)!,
      dangerSoft: Color.lerp(dangerSoft, other.dangerSoft, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
      warningSoft: Color.lerp(warningSoft, other.warningSoft, t)!,
      info: Color.lerp(info, other.info, t)!,
      infoSoft: Color.lerp(infoSoft, other.infoSoft, t)!,
      highlight: Color.lerp(highlight, other.highlight, t)!,
      highlightSoft: Color.lerp(highlightSoft, other.highlightSoft, t)!,
      onImage: Color.lerp(onImage, other.onImage, t)!,
      imageScrimTop: Color.lerp(imageScrimTop, other.imageScrimTop, t)!,
      imageScrimBottom: Color.lerp(imageScrimBottom, other.imageScrimBottom, t)!,
      qrBackground: Color.lerp(qrBackground, other.qrBackground, t)!,
      scannerBackground: Color.lerp(scannerBackground, other.scannerBackground, t)!,
      chartBar: Color.lerp(chartBar, other.chartBar, t)!,
      chartHighlight: Color.lerp(chartHighlight, other.chartHighlight, t)!,
      flagGreen: Color.lerp(flagGreen, other.flagGreen, t)!,
      flagRed: Color.lerp(flagRed, other.flagRed, t)!,
      flagYellow: Color.lerp(flagYellow, other.flagYellow, t)!,
      transparent: Color.lerp(transparent, other.transparent, t)!,
    );
  }
}

/// What a status means. Chips, notes and badges pick their colours from this.
enum StatusTone { neutral, success, danger, warning, info, highlight, accent }

/// The colours of the current theme. A theme built without [AppTheme] gets the palette of its brightness.
extension AppTokensContext on BuildContext {
  AppTokens get tokens {
    final theme = Theme.of(this);
    return theme.extension<AppTokens>() ??
        (theme.brightness == Brightness.dark ? AppTokens.dark : AppTokens.light);
  }
}
