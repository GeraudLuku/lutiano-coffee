import 'package:flutter/foundation.dart';

/// What the app should show about its version. A kill switch wins over everything; a build below the minimum is forced.
enum UpdateDecision { none, soft, forced, maintenance }

/// Reads one policy value by its Remote Config key. Kept apart from Firebase so the rules can be tested with a map.
abstract interface class PolicySource {
  int getInt(String key);
  bool getBool(String key);
  String getString(String key);
}

/// The Remote Config keys for one app on one platform. The defaults mean "no update needed", so a missing policy never blocks.
class UpdateKeys {
  const UpdateKeys({required this.app, required this.platform});

  /// `customer` or `seller`.
  final String app;

  /// `android` for now; iOS is added with its Firebase setup.
  final String platform;

  String get minBuild => '${app}_${platform}_min_build';
  String get recommendedBuild => '${app}_${platform}_recommended_build';
  String get storeUrl => '${app}_${platform}_store_url';
  String get killSwitch => '${app}_kill_switch';

  Map<String, Object> get defaults =>
      {minBuild: 0, recommendedBuild: 0, killSwitch: false, storeUrl: ''};
}

/// The policy for one app and platform. A build number of 0 means "no threshold".
@immutable
class UpdatePolicy {
  const UpdatePolicy({
    this.minBuild = 0,
    this.recommendedBuild = 0,
    this.killSwitch = false,
    this.storeUrl,
  });

  final int minBuild;
  final int recommendedBuild;
  final bool killSwitch;

  /// A store link that passed [safeStoreUrl], or null to use the app's own default.
  final String? storeUrl;

  factory UpdatePolicy.from(PolicySource source, UpdateKeys keys) => UpdatePolicy(
        minBuild: source.getInt(keys.minBuild),
        recommendedBuild: source.getInt(keys.recommendedBuild),
        killSwitch: source.getBool(keys.killSwitch),
        storeUrl: safeStoreUrl(source.getString(keys.storeUrl)),
      );
}

const _storeHosts = {'play.google.com', 'apps.apple.com'};

/// Accepts a store link only over https to a known store, so a bad Remote Config value cannot send users somewhere else.
String? safeStoreUrl(String raw) {
  final uri = Uri.tryParse(raw.trim());
  if (uri == null || uri.scheme != 'https' || !_storeHosts.contains(uri.host)) return null;
  return uri.toString();
}

/// The decision for an installed [build]. An unknown build (null or 0) is never forced or prompted, so a failed read cannot block.
UpdateDecision decideUpdate(UpdatePolicy policy, int? build) {
  if (policy.killSwitch) return UpdateDecision.maintenance;
  if (build == null || build <= 0) return UpdateDecision.none;
  if (build < policy.minBuild) return UpdateDecision.forced;
  if (build < policy.recommendedBuild) return UpdateDecision.soft;
  return UpdateDecision.none;
}

/// Whether the soft prompt should show now. A dismissal hides it for 24 hours, unless a newer recommended build has come out.
bool softPromptDue({
  required int recommendedBuild,
  required int? dismissedBuild,
  required DateTime? dismissedAt,
  required DateTime now,
}) {
  if (dismissedAt == null || dismissedBuild == null) return true;
  if (recommendedBuild > dismissedBuild) return true;
  return now.difference(dismissedAt) >= const Duration(hours: 24);
}
