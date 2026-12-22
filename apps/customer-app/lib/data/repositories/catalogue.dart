import 'package:lutiano_core/lutiano_core.dart';

import '../models.dart';

/// The public menu and sales points (readable without signing in).
class CatalogueRepository {
  CatalogueRepository(this._api);
  final ApiClient _api;

  Future<List<MenuCategory>> categories() async =>
      (await _api.getAll('/public/categories'))
          .map(MenuCategory.fromJson)
          .toList();

  /// One page of menu items; [path] is the products endpoint (all products, or one sales point's menu).
  Future<Paged<MenuItem>> _menuPage(String path,
          {String? category, String? q, int page = 1, int size = 20}) async =>
      Paged.fromJson(
          await _api.page(path,
              query: {
                if (category != null) 'category': category,
                if (q != null && q.isNotEmpty) 'q': q
              },
              page: page,
              size: size),
          MenuItem.fromJson);

  Future<Paged<MenuItem>> products(
          {String? category, String? q, int page = 1, int size = 20}) =>
      _menuPage('/public/products',
          category: category, q: q, page: page, size: size);

  /// One product as it is at a sales point: it says whether it is available there now.
  Future<MenuItem> productAt(String salesPointId, String id) async =>
      MenuItem.fromJson((await _api.get('/public/products/$id',
              query: {'operationId': salesPointId}) as Map)
          .cast<String, dynamic>());

  /// The products that sold most at one sales point over the last 30 days, most sold first.
  Future<Paged<MenuItem>> popularAt(String salesPointId,
          {int size = 6}) async =>
      Paged.fromJson(
          await _api.page('/public/products/popular',
              query: {'operationId': salesPointId}, size: size),
          MenuItem.fromJson);

  /// The menu at one sales point: each product says whether it is available there now.
  Future<Paged<MenuItem>> productsAt(String salesPointId,
          {String? category, String? q, int page = 1, int size = 20}) =>
      _menuPage('/public/operations/$salesPointId/products',
          category: category, q: q, page: page, size: size);

  /// The sales points matching the filters. With [lat] and [lng] each one gets its distance; [byDistance] lists the nearest first.
  /// With [productId] only those where that product is available now.
  Future<Paged<SalesPoint>> salesPoints({
    String? q,
    double? lat,
    double? lng,
    String? category,
    bool openOnly = false,
    bool byDistance = false,
    String? productId,
    int page = 1,
    int size = 20,
  }) async =>
      Paged.fromJson(
          await _api.page('/public/operations',
              query: {
                if (q != null && q.isNotEmpty) 'q': q,
                if (lat != null && lng != null) ...{
                  'lat': '$lat',
                  'lng': '$lng',
                },
                if (category != null) 'category': category,
                if (openOnly) 'open': 'true',
                if (byDistance) 'sort': 'distance',
                if (productId != null) 'productId': productId,
              },
              page: page,
              size: size),
          SalesPoint.fromJson);

  Future<SalesPoint> salesPoint(String id) async =>
      SalesPoint.fromJson((await _api.get('/public/operations/$id') as Map)
          .cast<String, dynamic>());

  /// The sales point behind a scanned or typed code ("LUTIANO:OP:…").
  Future<SalesPoint> salesPointByCode(String code) async => SalesPoint.fromJson(
      (await _api.get('/public/operations/by-qr', query: {'code': code.trim()})
              as Map)
          .cast<String, dynamic>());
}
