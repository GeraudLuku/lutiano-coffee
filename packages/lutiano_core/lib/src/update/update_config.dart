import 'dart:io' show Platform;

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_remote_config/firebase_remote_config.dart';
import 'package:flutter/foundation.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'update_policy.dart';

/// The update policy for this app and what the gate should show. Fail open: when Firebase, the network or the cache fails,
/// the defaults stay in place and the app runs. Android only for now; other platforms always report [UpdateDecision.none].
class UpdateController extends ChangeNotifier {
  UpdateController._();

  static final UpdateController instance = UpdateController._();

  static const _softBuildKey = 'update.soft.build';
  static const _softAtKey = 'update.soft.at';

  UpdateKeys? _keys;
  String _appName = '';
  String _defaultStoreUrl = '';
  UpdatePolicy _policy = const UpdatePolicy();
  String _versionName = '';
  int? _build;
  int? _dismissedBuild;
  DateTime? _dismissedAt;

  static bool get _supported => !kIsWeb && Platform.isAndroid;

  /// The version name shown to users, for example `0.2.0`. Empty until the cache has loaded.
  String get versionName => _versionName.isEmpty ? '—' : _versionName;

  /// Sets the app's identity: [app] is `customer` or `seller`, [appName] is shown in the copy, and [defaultStoreUrl] is
  /// used when the policy has no valid store link.
  void configure({required String app, required String appName, required String defaultStoreUrl}) {
    _keys = UpdateKeys(app: app, platform: 'android');
    _appName = appName;
    _defaultStoreUrl = defaultStoreUrl;
  }

  String get appName => _appName;

  /// The installed build number (the Android versionCode), or null when it is unknown.
  int? get build => _build;

  /// Where the update button goes.
  String get storeUrl => _policy.storeUrl ?? _defaultStoreUrl;

  /// What the gate shows right now.
  UpdateDecision get decision {
    final decision = decideUpdate(_policy, _build);
    if (decision != UpdateDecision.soft) return decision;
    final due = softPromptDue(
      recommendedBuild: _policy.recommendedBuild,
      dismissedBuild: _dismissedBuild,
      dismissedAt: _dismissedAt,
      now: DateTime.now(),
    );
    return due ? UpdateDecision.soft : UpdateDecision.none;
  }

  /// Reads the installed build and the last activated policy from the local cache. Called before the first frame, so the
  /// caller bounds it with a timeout. Never throws.
  Future<void> loadCached() async {
    try {
      final info = await PackageInfo.fromPlatform();
      _versionName = info.version;
      _build = int.tryParse(info.buildNumber);
    } catch (_) {/* the About screen shows a dash */}
    if (!_supported || _keys == null) {
      notifyListeners();
      return;
    }
    try {
      if (Firebase.apps.isEmpty) await Firebase.initializeApp();
      final remote = FirebaseRemoteConfig.instance;
      await remote.setConfigSettings(RemoteConfigSettings(
        fetchTimeout: const Duration(seconds: 10),
        minimumFetchInterval: kReleaseMode ? const Duration(hours: 1) : Duration.zero,
      ));
      await remote.setDefaults(_keys!.defaults);
      await remote.activate();
      _policy = _readPolicy(_RemoteSource(remote));
      final prefs = await SharedPreferences.getInstance();
      _dismissedBuild = prefs.getInt(_softBuildKey);
      final at = prefs.getInt(_softAtKey);
      _dismissedAt = at == null ? null : DateTime.fromMillisecondsSinceEpoch(at);
    } catch (_) {/* fail open: keep the defaults */}
    notifyListeners();
  }

  /// Fetches the newest policy and applies it. Runs in the background on start and on resume. Never throws; a failed fetch
  /// keeps the last known policy.
  Future<void> refresh() async {
    if (!_supported || _keys == null) return;
    try {
      final remote = FirebaseRemoteConfig.instance;
      await remote.fetch();
      await remote.activate();
      _policy = _readPolicy(_RemoteSource(remote));
      notifyListeners();
    } catch (_) {/* keep the last known policy */}
  }

  UpdatePolicy _readPolicy(PolicySource source) =>
      UpdatePolicy.from(kDebugMode ? _DebugOverride(source, _keys!) : source, _keys!);

  /// "Later" on the soft prompt: hidden until a newer build is recommended or 24 hours pass.
  Future<void> dismissSoft() async {
    _dismissedBuild = _policy.recommendedBuild;
    _dismissedAt = DateTime.now();
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_softBuildKey, _dismissedBuild!);
      await prefs.setInt(_softAtKey, _dismissedAt!.millisecondsSinceEpoch);
    } catch (_) {/* the dismissal still holds for this session */}
  }

  /// Replaces the policy in tests, without Firebase or the cache.
  @visibleForTesting
  void setForTest({UpdatePolicy? policy, int? build, int? dismissedBuild, DateTime? dismissedAt}) {
    _policy = policy ?? _policy;
    _build = build ?? _build;
    _dismissedBuild = dismissedBuild;
    _dismissedAt = dismissedAt;
    notifyListeners();
  }
}

/// Debug builds only: lets a developer force the gate without touching Remote Config. Pass the values with
/// `--dart-define=UPDATE_TEST_MIN_BUILD=2`, `UPDATE_TEST_RECOMMENDED_BUILD=2` or `UPDATE_TEST_KILL_SWITCH=true`.
/// Unset values leave the Remote Config policy in place. Release builds never read these defines.
class _DebugOverride implements PolicySource {
  _DebugOverride(this._source, this._keys);

  final PolicySource _source;
  final UpdateKeys _keys;

  static const _minBuild = int.fromEnvironment('UPDATE_TEST_MIN_BUILD', defaultValue: -1);
  static const _recommendedBuild = int.fromEnvironment('UPDATE_TEST_RECOMMENDED_BUILD', defaultValue: -1);
  static const _killSwitch = bool.fromEnvironment('UPDATE_TEST_KILL_SWITCH');

  @override
  int getInt(String key) {
    if (key == _keys.minBuild && _minBuild >= 0) return _minBuild;
    if (key == _keys.recommendedBuild && _recommendedBuild >= 0) return _recommendedBuild;
    return _source.getInt(key);
  }

  @override
  bool getBool(String key) =>
      (key == _keys.killSwitch && _killSwitch) || _source.getBool(key);

  @override
  String getString(String key) => _source.getString(key);
}

class _RemoteSource implements PolicySource {
  _RemoteSource(this._remote);

  final FirebaseRemoteConfig _remote;

  @override
  int getInt(String key) => _remote.getInt(key);

  @override
  bool getBool(String key) => _remote.getBool(key);

  @override
  String getString(String key) => _remote.getString(key);
}
