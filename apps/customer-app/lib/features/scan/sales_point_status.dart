import 'package:flutter/widgets.dart';
import 'package:intl/intl.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';

/// The open or closed line of a sales point: "Open now", or "Closed · Opens at 7:00 AM" (later days name the day).
/// Douala time is UTC+1 all year, so the hours are read against that clock whatever the phone's time zone is.
String salesPointStatus(BuildContext context, SalesPoint p) {
  final l = context.l10n;
  if (p.openNow) return l.openNow;
  final nowDouala = DateTime.now().toUtc().add(const Duration(hours: 1));
  final next = p.nextOpening(nowDouala);
  if (next == null) return l.closedNow;
  final time = _clock(context, next.opens);
  if (next.daysAhead == 0) return l.closedOpensAt(time);
  return '${l.closedNow} · ${l.opensOnAt(_dayName(context, next.weekday), time)}';
}

/// "Café", "Restaurant" or "Other", in the customer's language.
String categoryLabel(BuildContext context, String category) {
  final l = context.l10n;
  return switch (category) {
    'CAFE' => l.cafe,
    'RESTAURANT' => l.restaurant,
    _ => l.otherType,
  };
}

/// "07:00" as the phone's language writes a clock time: "7:00 AM" in English, "07:00" in French.
String _clock(BuildContext context, String hhmm) {
  final parts = hhmm.split(':');
  final when = DateTime(2000, 1, 1, int.parse(parts[0]), int.parse(parts[1]));
  return DateFormat.jm(Localizations.localeOf(context).toString()).format(when);
}

String _dayName(BuildContext context, int weekday) {
  final l = context.l10n;
  return switch (weekday) {
    1 => l.monday,
    2 => l.tuesday,
    3 => l.wednesday,
    4 => l.thursday,
    5 => l.friday,
    6 => l.saturday,
    _ => l.sunday,
  };
}
