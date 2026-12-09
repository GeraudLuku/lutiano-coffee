import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_core/lutiano_core.dart';

/// A policy source backed by a map, standing in for Remote Config.
class _MapSource implements PolicySource {
  _MapSource(this.values);
  final Map<String, Object> values;

  @override
  int getInt(String key) => (values[key] as int?) ?? 0;

  @override
  bool getBool(String key) => (values[key] as bool?) ?? false;

  @override
  String getString(String key) => (values[key] as String?) ?? '';
}

void main() {
  group('decideUpdate', () {
    test('a kill switch beats forced and soft, for any build', () {
      const p = UpdatePolicy(minBuild: 50, recommendedBuild: 60, killSwitch: true);
      expect(decideUpdate(p, 10), UpdateDecision.maintenance);
      expect(decideUpdate(p, 55), UpdateDecision.maintenance);
      expect(decideUpdate(p, null), UpdateDecision.maintenance);
    });

    test('a build below the minimum is forced', () {
      const p = UpdatePolicy(minBuild: 50, recommendedBuild: 60);
      expect(decideUpdate(p, 49), UpdateDecision.forced);
    });

    test('a build equal to the minimum is not forced', () {
      const p = UpdatePolicy(minBuild: 50, recommendedBuild: 60);
      expect(decideUpdate(p, 50), UpdateDecision.soft);
    });

    test('forced wins over soft when both apply', () {
      const p = UpdatePolicy(minBuild: 50, recommendedBuild: 60);
      expect(decideUpdate(p, 45), UpdateDecision.forced);
    });

    test('a build below the recommended one (and at or above the minimum) gets the soft prompt', () {
      const p = UpdatePolicy(minBuild: 50, recommendedBuild: 60);
      expect(decideUpdate(p, 55), UpdateDecision.soft);
    });

    test('a build equal to the recommended one is not prompted', () {
      const p = UpdatePolicy(minBuild: 50, recommendedBuild: 60);
      expect(decideUpdate(p, 60), UpdateDecision.none);
    });

    test('an unknown build (null or 0) is never forced or prompted', () {
      const p = UpdatePolicy(minBuild: 50, recommendedBuild: 60);
      expect(decideUpdate(p, null), UpdateDecision.none);
      expect(decideUpdate(p, 0), UpdateDecision.none);
    });

    test('the defaults never block: no threshold and no kill switch give none', () {
      expect(decideUpdate(const UpdatePolicy(), 1), UpdateDecision.none);
      expect(decideUpdate(const UpdatePolicy(), null), UpdateDecision.none);
    });
  });

  group('softPromptDue', () {
    final now = DateTime(2026, 12, 4, 12);

    test('is due when nothing was dismissed', () {
      expect(
        softPromptDue(recommendedBuild: 60, dismissedBuild: null, dismissedAt: null, now: now),
        isTrue,
      );
    });

    test('is hidden for 24 hours after a dismissal', () {
      expect(
        softPromptDue(
          recommendedBuild: 60,
          dismissedBuild: 60,
          dismissedAt: now.subtract(const Duration(hours: 23)),
          now: now,
        ),
        isFalse,
      );
    });

    test('is due again after 24 hours', () {
      expect(
        softPromptDue(
          recommendedBuild: 60,
          dismissedBuild: 60,
          dismissedAt: now.subtract(const Duration(hours: 24)),
          now: now,
        ),
        isTrue,
      );
    });

    test('is due at once when a newer recommended build comes out', () {
      expect(
        softPromptDue(
          recommendedBuild: 61,
          dismissedBuild: 60,
          dismissedAt: now.subtract(const Duration(hours: 1)),
          now: now,
        ),
        isTrue,
      );
    });
  });

  group('UpdatePolicy.from', () {
    UpdateKeys keys() => const UpdateKeys(app: 'customer', platform: 'android');

    test('reads the keys for this app and platform', () {
      final policy = UpdatePolicy.from(
        _MapSource({
          'customer_android_min_build': 50,
          'customer_android_recommended_build': 60,
          'customer_kill_switch': false,
          'customer_android_store_url': 'https://play.google.com/store/apps/details?id=com.lutiano.lutiano_customer',
        }),
        keys(),
      );
      expect(policy.minBuild, 50);
      expect(policy.recommendedBuild, 60);
      expect(policy.killSwitch, isFalse);
      expect(policy.storeUrl, startsWith('https://play.google.com/'));
    });

    test('a store link that is not https or not a known store falls back to the default', () {
      expect(safeStoreUrl('http://play.google.com/store/apps/details?id=x'), isNull);
      expect(safeStoreUrl('https://evil.example.com/store'), isNull);
      expect(safeStoreUrl(''), isNull);
      expect(safeStoreUrl('https://apps.apple.com/app/id123'), 'https://apps.apple.com/app/id123');
    });
  });
}
