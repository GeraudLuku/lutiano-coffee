import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart' show Locale;
import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart' show ThemeMode;
import 'package:shared_preferences/shared_preferences.dart';

import '../data/models.dart';

/// Choices kept on this phone: the app language (null follows the phone) and the sales points the customer visited lately.
/// Without [prefs] (tests) they only last while the app runs.
class AppSettings extends ChangeNotifier {
  AppSettings([this._prefs]);
  final SharedPreferences? _prefs;

  static const _language = 'language',
      _theme = 'themeMode',
      _recent = 'recentSalesPoints',
      _welcomed = 'welcomed',
      _cart = 'cart';

  /// The cart as last saved on this phone (JSON), or null.
  String? get savedCart => _prefs?.getString(_cart);

  /// Saves the cart; null removes it.
  Future<void> saveCart(String? json) async {
    if (json == null) {
      await _prefs?.remove(_cart);
    } else {
      await _prefs?.setString(_cart, json);
    }
  }

  static Future<AppSettings> load() async =>
      AppSettings(await SharedPreferences.getInstance());

  String? _lang, _themeName;
  List<Map<String, String>>? _recentPoints;
  bool? _seenWelcome;

  String? get languageCode => _lang ?? _prefs?.getString(_language);
  Locale? get locale => languageCode == null ? null : Locale(languageCode!);

  Future<void> setLanguage(String? code) async {
    _lang = code;
    code == null
        ? await _prefs?.remove(_language)
        : await _prefs?.setString(_language, code);
    if (code == null) _lang = null;
    notifyListeners();
  }

  /// The theme the customer chose; System follows the phone.
  ThemeMode get themeMode =>
      themeModeFromName(_themeName ?? _prefs?.getString(_theme));

  Future<void> setThemeMode(ThemeMode mode) async {
    _themeName = themeModeName(mode);
    await _prefs?.setString(_theme, _themeName!);
    notifyListeners();
  }

  /// Whether the welcome slides were shown already.
  bool get seenWelcome => _seenWelcome ?? _prefs?.getBool(_welcomed) ?? false;

  Future<void> markWelcomeSeen() async {
    _seenWelcome = true;
    await _prefs?.setBool(_welcomed, true);
    notifyListeners();
  }

  /// The last sales points opened, newest first: {id, name}.
  List<Map<String, String>> get recentSalesPoints {
    if (_recentPoints != null) return _recentPoints!;
    final raw = _prefs?.getString(_recent);
    if (raw == null) return const [];
    try {
      return [
        for (final e in jsonDecode(raw) as List)
          (e as Map).cast<String, String>()
      ];
    } catch (_) {
      return const [];
    }
  }

  /// Keeps what Home shows for a recent point: name, address, type and photo (the open status is fetched fresh).
  Future<void> rememberSalesPoint(SalesPoint point) async {
    final entry = {
      'id': point.id,
      'name': point.name,
      'place': point.place,
      'type': point.type,
      'imageUrl': point.imageUrl ?? '',
    };
    final list = [entry, ...recentSalesPoints.where((p) => p['id'] != point.id)]
        .take(5)
        .toList();
    _recentPoints = list;
    await _prefs?.setString(_recent, jsonEncode(list));
    notifyListeners();
  }
}
