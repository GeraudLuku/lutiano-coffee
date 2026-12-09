import 'dart:math' as math;

import 'package:geolocator/geolocator.dart';
import 'package:intl/intl.dart';
import 'package:latlong2/latlong.dart';

/// What the customer allowed the app to know about where the phone is.
enum LocationAccess { granted, denied, deniedForever, serviceOff }

/// Reads the phone's position for the sales point list and map. The position is only used to measure distances from the server.
abstract final class DeviceLocation {
  /// The access now, without asking. A missing location plugin counts as denied.
  static Future<LocationAccess> access() async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        return LocationAccess.serviceOff;
      }
      return switch (await Geolocator.checkPermission()) {
        LocationPermission.always ||
        LocationPermission.whileInUse =>
          LocationAccess.granted,
        LocationPermission.deniedForever => LocationAccess.deniedForever,
        _ => LocationAccess.denied,
      };
    } catch (_) {
      return LocationAccess.denied;
    }
  }

  /// Asks the customer for permission when it was never asked, then returns the access.
  static Future<LocationAccess> request() async {
    try {
      if (await Geolocator.checkPermission() == LocationPermission.denied) {
        await Geolocator.requestPermission();
      }
    } catch (_) {
      // no location plugin: the access below stays denied
    }
    return access();
  }

  /// The position now, or null when it cannot be had within ten seconds.
  static Future<LatLng?> current() async {
    try {
      final p = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.high,
              timeLimit: Duration(seconds: 10)));
      return LatLng(p.latitude, p.longitude);
    } catch (_) {
      return null;
    }
  }

  /// Opens the system settings page where the customer can allow location.
  static Future<bool> openSettings() async {
    try {
      return await Geolocator.openAppSettings();
    } catch (_) {
      return false;
    }
  }

  /// "150 m" under a kilometre, "1.2 km" above it, with the decimal mark of [locale].
  static String distanceText(int metres, String locale) => metres < 1000
      ? '$metres m'
      : '${NumberFormat('0.0', locale).format(metres / 1000)} km';

  /// Minutes to walk [metres] at about 80 metres a minute (at least one).
  static int walkMinutes(int metres) => math.max(1, (metres / 80).ceil());
}
