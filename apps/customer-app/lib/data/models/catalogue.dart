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
      this.imageUrl,
      this.description});
  factory Addon.fromJson(Map<String, dynamic> j) => Addon(
      id: asString(j['id']),
      name: asString(j['name']),
      priceXaf: asInt(j['price_xaf']),
      imageUrl: asStringOrNull(j['image_url']),
      description: asStringOrNull(j['description']));
  final String id, name;
  final int priceXaf;
  final String? imageUrl;
  final String? description;
}

/// A set of add-ons a drink offers as a whole, with the rule for how many the customer chooses.
/// [maxSelect] null means no limit; [defaultAddonId] is pre-selected for the customer (the API sends only free defaults).
class AddonGroup {
  const AddonGroup({
    required this.id,
    required this.name,
    this.description,
    this.minSelect = 0,
    this.maxSelect,
    this.defaultAddonId,
    this.addons = const [],
  });

  factory AddonGroup.fromJson(Map<String, dynamic> j) => AddonGroup(
        id: asString(j['id']),
        name: asString(j['name']),
        description: asStringOrNull(j['description']),
        minSelect: asInt(j['min_select']),
        maxSelect: j['max_select'] == null ? null : asInt(j['max_select']),
        defaultAddonId: asStringOrNull(j['default_addon_id']),
        addons: asList(j['addons']).map(Addon.fromJson).toList(),
      );

  final String id, name;
  final String? description;
  final int minSelect;
  final int? maxSelect;
  final String? defaultAddonId;
  final List<Addon> addons;

  /// The customer must choose at least one before the drink can be added.
  bool get required => minSelect >= 1;

  /// The customer chooses one add-on at a time: choosing another replaces it.
  bool get single => maxSelect == 1;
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
    this.addonGroups = const [],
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
        addonGroups:
            asList(j['addon_groups']).map(AddonGroup.fromJson).toList(),
        available: j['available'] == null ? true : asBool(j['available']),
      );

  final String id, name, category;
  final int priceXaf;
  final String? description, imageUrl;
  final List<ProductSize> sizes;

  /// Every add-on the drink offers, flat (groups below say how they are chosen).
  final List<Addon> addons;
  final List<AddonGroup> addonGroups;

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
        category:
            asString(j['category']).isEmpty ? 'OTHER' : asString(j['category']),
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
  ({int weekday, String opens, int daysAhead})? nextOpening(
      DateTime nowDouala) {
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
