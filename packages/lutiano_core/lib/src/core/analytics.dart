import 'dart:io' show Platform;

import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

/// Usage events that measure the shopping journey (Firebase Analytics, Android only, like push and crash reports).
/// No names, emails or phone numbers are sent. Nothing is sent when Firebase is not set up on this build or under `flutter test`,
/// and a failure never reaches the screen.
class Analytics {
  Analytics._();

  static FirebaseAnalytics? _firebase;
  static bool _off = kIsWeb ||
      !Platform.isAndroid ||
      Platform.environment.containsKey('FLUTTER_TEST');

  static Future<FirebaseAnalytics?> _instance() async {
    if (_off) return null;
    if (_firebase != null) return _firebase;
    try {
      if (Firebase.apps.isEmpty) await Firebase.initializeApp();
      return _firebase = FirebaseAnalytics.instance;
    } catch (_) {
      _off = true; // no Firebase on this build: stay quiet from now on
      return null;
    }
  }

  /// Records [event] (snake_case, as in the proposal) with optional plain values.
  static void log(String event, [Map<String, Object>? parameters]) {
    _instance()
        .then((a) => a?.logEvent(name: event, parameters: parameters))
        .catchError((_) {});
  }
}
