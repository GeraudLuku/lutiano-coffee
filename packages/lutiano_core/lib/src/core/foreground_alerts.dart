import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:material_ui/material_ui.dart';

import '../widgets/in_app_banner.dart';
import 'push_message.dart';

/// Rings the phone while the app is open. Android shows nothing for a push then, so this is the alert: the phone's own
/// default sound and vibration, once per notification.
abstract class ForegroundAlerts {
  /// Creates the channel the alerts use. [onTap] receives the related id when the person taps an alert.
  Future<void> init(
      {required String channelName,
      required void Function(String relatedId) onTap});

  Future<void> ring({required String title, required String body, String? relatedId});
}

class LocalNotificationAlerts implements ForegroundAlerts {
  static const _channelId = 'order_alerts';
  final _plugin = FlutterLocalNotificationsPlugin();
  String _channelName = '';

  @override
  Future<void> init(
      {required String channelName,
      required void Function(String relatedId) onTap}) async {
    _channelName = channelName;
    await _plugin.initialize(
      settings: const InitializationSettings(
          android: AndroidInitializationSettings('@mipmap/ic_launcher')),
      onDidReceiveNotificationResponse: (response) {
        final id = response.payload;
        if (id != null && id.isNotEmpty) onTap(id);
      },
    );
    await _plugin
        .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(AndroidNotificationChannel(
            _channelId, channelName,
            importance: Importance.high));
  }

  @override
  Future<void> ring(
          {required String title, required String body, String? relatedId}) =>
      _plugin.show(
        id: DateTime.now().millisecondsSinceEpoch.remainder(1 << 30),
        title: title,
        body: body,
        payload: relatedId,
        notificationDetails: NotificationDetails(
            android: AndroidNotificationDetails(_channelId, _channelName,
                importance: Importance.high,
                priority: Priority.high,
                playSound: true,
                enableVibration: true,
                timeoutAfter: 8000)),
      );
}

/// A new order (or an order update) while the app is open: rings once and shows a banner that opens the order.
Future<void> alertOrder({
  required ForegroundAlerts alerts,
  required NavigatorState navigator,
  required PushMessage message,
  required String viewLabel,
  required void Function(String relatedId) onView,
}) async {
  await alerts.ring(
      title: message.title, body: message.body, relatedId: message.relatedId);
  final id = message.relatedId;
  if (id == null) return;
  InAppBanner.show(navigator,
      title: message.title,
      body: message.body.isEmpty ? null : message.body,
      actionLabel: viewLabel,
      onAction: () => onView(id));
}
