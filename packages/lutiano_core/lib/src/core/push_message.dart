import 'package:firebase_messaging/firebase_messaging.dart';

/// A push notification that arrived while the app was open: what it says, and what it is about (set by the server).
class PushMessage {
  const PushMessage({
    required this.title,
    required this.body,
    this.event,
    this.notificationId,
    this.relatedType,
    this.relatedId,
  });

  factory PushMessage.fromRemote(RemoteMessage m) {
    String? text(String key) {
      final v = m.data[key];
      return v is String && v.isNotEmpty ? v : null;
    }

    return PushMessage(
      title: m.notification?.title ?? '',
      body: m.notification?.body ?? '',
      event: text('event'),
      notificationId: text('notificationId'),
      relatedType: text('relatedType'),
      relatedId: text('relatedId'),
    );
  }

  final String title, body;

  /// The kind of event, such as ORDER_PLACED.
  final String? event;
  final String? notificationId;

  /// What the message is about, such as customer_order, and its id.
  final String? relatedType, relatedId;
}
