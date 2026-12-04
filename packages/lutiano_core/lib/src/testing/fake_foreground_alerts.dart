import '../core/foreground_alerts.dart';

/// Records what would have rung, for tests.
class FakeForegroundAlerts implements ForegroundAlerts {
  final rings = <({String title, String body, String? relatedId})>[];

  @override
  Future<void> init({required String channelName, required void Function(String relatedId) onTap}) async {}

  @override
  Future<void> ring({required String title, required String body, String? relatedId}) async =>
      rings.add((title: title, body: body, relatedId: relatedId));
}
