import 'package:lutiano_core/lutiano_core.dart';

class MenuCategory {
  const MenuCategory({required this.id, required this.name, this.imageUrl});
  factory MenuCategory.fromJson(Map<String, dynamic> j) => MenuCategory(
      id: asString(j['id']),
      name: asString(j['name']),
      imageUrl: asStringOrNull(j['image_url']));
  final String id, name;
  final String? imageUrl;
}

/// A size of a product (e.g. Small, Regular, Large) with its own price.
class ProductSize {
  const ProductSize(
      {required this.id, required this.name, required this.priceXaf});
  factory ProductSize.fromJson(Map<String, dynamic> j) => ProductSize(
      id: asString(j['id']),
      name: asString(j['variant_name']),
      priceXaf: asInt(j['price_xaf']));
  final String id, name;
  final int priceXaf;
}

class Addon {
  const Addon(
      {required this.id,
      required this.name,
      required this.priceXaf,
      this.imageUrl});
  factory Addon.fromJson(Map<String, dynamic> j) => Addon(
      id: asString(j['id']),
      name: asString(j['name']),
      priceXaf: asInt(j['price_xaf']),
      imageUrl: asStringOrNull(j['image_url']));
  final String id, name;
  final int priceXaf;
  final String? imageUrl;
}

/// A product on the menu. A product with [sizes] is sold by size (its price is the lowest one).
class MenuItem {
  const MenuItem({
    required this.id,
    required this.name,
    required this.category,
    required this.priceXaf,
    this.description,
    this.imageUrl,
    this.sizes = const [],
    this.addons = const [],
    this.available = true,
  });

  factory MenuItem.fromJson(Map<String, dynamic> j) => MenuItem(
        id: asString(j['id']),
        name: asString(j['name']),
        category: asString(j['category']),
        priceXaf: asInt(j['price_xaf']),
        description: asStringOrNull(j['description']),
        imageUrl: asStringOrNull(j['image_url']),
        sizes: asList(j['variants']).map(ProductSize.fromJson).toList(),
        addons: asList(j['addons']).map(Addon.fromJson).toList(),
        available: j['available'] == null ? true : asBool(j['available']),
      );

  final String id, name, category;
  final int priceXaf;
  final String? description, imageUrl;
  final List<ProductSize> sizes;
  final List<Addon> addons;

  /// At the sales point being browsed: whether it can be had there now.
  final bool available;

  bool get hasSizes => sizes.isNotEmpty;

  /// Sizes at different prices must be chosen by the customer: picking one for them would pick the price too.
  bool get sizeRequired => sizes.map((s) => s.priceXaf).toSet().length > 1;
}

class OpeningHours {
  const OpeningHours(this.weekday, this.opens, this.closes);
  factory OpeningHours.fromJson(Map<String, dynamic> j) => OpeningHours(
      asInt(j['weekday']),
      asString(j['opens']).substring(0, 5),
      asString(j['closes']).substring(0, 5));
  final int weekday;
  final String opens, closes;
}

/// A LUTIANO sales point (a shop, a mobile barista or a market stand).
class SalesPoint {
  const SalesPoint({
    required this.id,
    required this.name,
    required this.type,
    required this.openNow,
    this.address,
    this.city,
    this.description,
    this.imageUrl,
    this.hours = const [],
    this.paymentMethods = const [],
    this.category = 'OTHER',
    this.latitude,
    this.longitude,
    this.distanceM,
  });

  factory SalesPoint.fromJson(Map<String, dynamic> j) => SalesPoint(
        id: asString(j['id']),
        name: asString(j['name']),
        type: asString(j['type']),
        openNow: asBool(j['open_now']),
        address: asStringOrNull(j['address']),
        city: asStringOrNull(j['city']),
        description: asStringOrNull(j['description']),
        imageUrl: asStringOrNull(j['image_url']),
        hours: asList(j['hours']).map(OpeningHours.fromJson).toList(),
        paymentMethods: ((j['payment_methods'] as List?) ?? const [])
            .map((e) => '$e')
            .toList(),
        category: asString(j['category']).isEmpty
            ? 'OTHER'
            : asString(j['category']),
        latitude: (j['latitude'] as num?)?.toDouble(),
        longitude: (j['longitude'] as num?)?.toDouble(),
        distanceM: j['distance_m'] == null ? null : asInt(j['distance_m']),
      );

  final String id, name, type;
  final bool openNow;
  final String? address, city, description, imageUrl;
  final List<OpeningHours> hours;
  final List<String> paymentMethods;

  /// CAFE, RESTAURANT or OTHER.
  final String category;
  final double? latitude, longitude;

  /// Metres from the customer's position, when the list was asked for one.
  final int? distanceM;

  String get place =>
      [address, city].whereType<String>().where((s) => s.isNotEmpty).join(', ');

  /// The first opening after [nowDouala], a wall-clock time in Douala (1 hour ahead of UTC), within the next week; null when no
  /// hours are set. [daysAhead] is 0 when it is later the same day.
  ({int weekday, String opens, int daysAhead})? nextOpening(DateTime nowDouala) {
    if (hours.isEmpty) return null;
    final nowMinutes = nowDouala.hour * 60 + nowDouala.minute;
    for (var ahead = 0; ahead < 7; ahead++) {
      final day = nowDouala.add(Duration(days: ahead));
      final opens = hours
          .where((h) => h.weekday == day.weekday)
          .map((h) => h.opens)
          .toList()
        ..sort();
      for (final time in opens) {
        if (ahead > 0 || _minutesOf(time) > nowMinutes) {
          return (weekday: day.weekday, opens: time, daysAhead: ahead);
        }
      }
    }
    return null;
  }

  static int _minutesOf(String hhmm) {
    final parts = hhmm.split(':');
    return int.parse(parts[0]) * 60 + int.parse(parts[1]);
  }
}
