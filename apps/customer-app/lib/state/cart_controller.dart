import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';

import '../data/models.dart';

/// One line of the cart: a product (and size) with add-ons and a quantity. Lines are told apart by product, size and add-ons.
class CartLine {
  CartLine(
      {required this.productId,
      required this.name,
      required this.baseXaf,
      required this.addons,
      required this.quantity,
      this.sizeName,
      this.imageUrl});

  /// A line for a product on the menu, in a size if it has sizes.
  factory CartLine.of(MenuItem item,
          {ProductSize? size,
          List<Addon> addons = const [],
          int quantity = 1}) =>
      CartLine(
          productId: size?.id ?? item.id,
          name: item.name,
          sizeName: size?.name,
          imageUrl: item.imageUrl,
          baseXaf: size?.priceXaf ?? item.priceXaf,
          addons: addons,
          quantity: quantity);

  /// The id the API sells: the size when there is one, otherwise the product.
  final String productId;
  final String name;
  final String? sizeName;

  /// Shown as a thumbnail in the cart and at checkout.
  final String? imageUrl;

  /// The price of the product (or size) without add-ons.
  final int baseXaf;
  final List<Addon> addons;
  int quantity;

  String get key =>
      '$productId|${(addons.map((a) => a.id).toList()..sort()).join(',')}';
  int get unitXaf => baseXaf + addons.fold(0, (s, a) => s + a.priceXaf);
  int get totalXaf => unitXaf * quantity;

  Map<String, Object?> toJson() => {
        'productId': productId,
        'name': name,
        'sizeName': sizeName,
        'imageUrl': imageUrl,
        'baseXaf': baseXaf,
        'quantity': quantity,
        'addons': [
          for (final a in addons)
            {'id': a.id, 'name': a.name, 'priceXaf': a.priceXaf}
        ],
      };

  factory CartLine.fromJson(Map<String, dynamic> j) => CartLine(
        productId: j['productId'] as String,
        name: j['name'] as String,
        sizeName: j['sizeName'] as String?,
        imageUrl: j['imageUrl'] as String?,
        baseXaf: j['baseXaf'] as int,
        quantity: j['quantity'] as int,
        addons: [
          for (final a in j['addons'] as List)
            Addon(
                id: (a as Map)['id'] as String,
                name: a['name'] as String,
                priceXaf: a['priceXaf'] as int)
        ],
      );
}

/// What the customer is about to order. A cart belongs to one sales point (choosing another empties it) and to one owner:
/// a guest, or the account that signed in on this phone. It is saved on the phone after every change.
class CartController extends ChangeNotifier {
  CartController({this.onChanged});

  /// Receives the saved form of the cart after each change; null means there is nothing to keep.
  final void Function(String? json)? onChanged;

  /// Owner of a cart started before sign-in.
  static const guest = 'guest';

  final Map<String, CartLine> _lines = {};
  String? _salesPointId;
  String? _salesPointName;
  String? _checkoutKey;
  String _owner = guest;

  String get owner => _owner;
  String? get salesPointId => _salesPointId;
  String? get salesPointName => _salesPointName;
  List<CartLine> get lines => _lines.values.toList();
  bool get isEmpty => _lines.isEmpty;
  int get count => _lines.values.fold(0, (s, l) => s + l.quantity);
  int get totalXaf => _lines.values.fold(0, (s, l) => s + l.totalXaf);

  /// Sent with the order so a retry after a bad network never places it twice. Changes when the cart changes.
  String get checkoutKey {
    if (_checkoutKey == null) {
      _checkoutKey = _newKey();
      _save(); // saved at once, so a retry after the app is closed reuses it
    }
    return _checkoutKey!;
  }

  /// Ties the cart to a sales point; a different one starts an empty cart.
  void bindTo(String salesPointId, String salesPointName) {
    if (_salesPointId == salesPointId) return;
    _salesPointId = salesPointId;
    _salesPointName = salesPointName;
    _lines.clear();
    _changed();
  }

  /// A signed-in account takes over the guest cart. A cart that belongs to another account is never shown to this one.
  void adopt(String accountId) {
    if (_owner == accountId) return;
    if (_owner != guest) _empty();
    _owner = accountId;
    _changed();
  }

  /// Sign-out: the cart is cleared and the phone is back to a guest.
  void reset() {
    _empty();
    _owner = guest;
    _changed();
  }

  /// Without a session, a cart that belongs to an account is dropped; a guest cart stays.
  void dropAccountCart() {
    if (_owner != guest) reset();
  }

  /// Loads the cart saved on this phone. A damaged save is ignored.
  void restore(String? json) {
    if (json == null) return;
    try {
      final j = jsonDecode(json) as Map<String, dynamic>;
      _owner = j['owner'] as String? ?? guest;
      _salesPointId = j['salesPointId'] as String?;
      _salesPointName = j['salesPointName'] as String?;
      _checkoutKey = j['checkoutKey'] as String?;
      for (final l in (j['lines'] as List? ?? const [])) {
        final line = CartLine.fromJson((l as Map).cast<String, dynamic>());
        _lines[line.key] = line;
      }
    } catch (_) {
      _empty();
      _owner = guest;
    }
  }

  void add(CartLine line) {
    final existing = _lines[line.key];
    if (existing == null) {
      _lines[line.key] = line;
    } else {
      existing.quantity += line.quantity;
    }
    _changed();
  }

  void setQuantity(String key, int quantity) {
    if (quantity <= 0) {
      _lines.remove(key);
    } else {
      _lines[key]?.quantity = quantity;
    }
    _changed();
  }

  /// After a successful order: the lines go, while the owner and the sales point stay.
  void clear() {
    _lines.clear();
    _changed();
  }

  void _empty() {
    _lines.clear();
    _salesPointId = null;
    _salesPointName = null;
    _checkoutKey = null;
  }

  void _changed() {
    _checkoutKey = null;
    _save();
    notifyListeners();
  }

  void _save() {
    final save = onChanged;
    if (save == null) return;
    final nothingToKeep =
        _owner == guest && _lines.isEmpty && _salesPointId == null;
    save(nothingToKeep ? null : jsonEncode(_toJson()));
  }

  Map<String, Object?> _toJson() => {
        'owner': _owner,
        'salesPointId': _salesPointId,
        'salesPointName': _salesPointName,
        'checkoutKey': _checkoutKey,
        'lines': [for (final l in _lines.values) l.toJson()],
      };

  static String _newKey() {
    final r = Random.secure();
    return List.generate(
        16, (_) => r.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
  }
}
