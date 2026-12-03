import 'package:flutter_test/flutter_test.dart';
import 'package:lutiano_customer/core/location.dart';
import 'package:lutiano_customer/data/models.dart';

/// Opens Monday to Friday, 07:00 to 20:00, with nothing on the weekend.
SalesPoint _weekdays() => SalesPoint(
      id: 'op1',
      name: 'Bonapriso Cafe',
      type: 'FIXED_POS',
      openNow: false,
      hours: [
        for (var d = 1; d <= 5; d++) OpeningHours(d, '07:00', '20:00'),
      ],
    );

void main() {
  // Douala wall-clock times: 2026-12-07 is a Monday, 2026-12-12 a Saturday.
  group('next opening', () {
    test('later the same day, before it opens', () {
      final next = _weekdays().nextOpening(DateTime.utc(2026, 12, 7, 6, 0));
      expect(next, (weekday: 1, opens: '07:00', daysAhead: 0));
    });

    test('the next day, after it closes', () {
      final next = _weekdays().nextOpening(DateTime.utc(2026, 12, 7, 21, 0));
      expect(next, (weekday: 2, opens: '07:00', daysAhead: 1));
    });

    test('skips the weekend to Monday', () {
      final next = _weekdays().nextOpening(DateTime.utc(2026, 12, 12, 10, 0));
      expect(next, (weekday: 1, opens: '07:00', daysAhead: 2));
    });

    test('no hours set means no next opening', () {
      const always = SalesPoint(
          id: 'op2', name: 'Akwa', type: 'MOBILE', openNow: true);
      expect(always.nextOpening(DateTime.utc(2026, 12, 7, 21, 0)), isNull);
    });
  });

  group('distance and walking time', () {
    test('metres under a kilometre, kilometres above, one decimal', () {
      expect(DeviceLocation.distanceText(150, 'en'), '150 m');
      expect(DeviceLocation.distanceText(1249, 'en'), '1.2 km');
    });

    test('a walk is about 80 metres a minute, and at least one minute', () {
      expect(DeviceLocation.walkMinutes(150), 2);
      expect(DeviceLocation.walkMinutes(10), 1);
    });
  });
}
