import 'package:flutter/foundation.dart';
import 'package:lutiano_core/lutiano_core.dart';

import '../core/config.dart';
import '../data/models.dart';
import '../data/repositories.dart';
import 'app_settings.dart';
import 'cart_controller.dart';

/// Who is signed in, their favourites and cart. Browsing the menu needs no account.
class AppState extends ChangeNotifier {
  /// [tokenStore] keeps the session between launches; without it (tests) a session only lasts while the app runs.
  AppState({ApiClient? api, AppSettings? settings, this.tokenStore})
      : api = api ??
            ApiClient(
                baseUrl: AppConfig.apiBase, timeout: AppConfig.requestTimeout),
        settings = settings ?? AppSettings() {
    this.settings.addListener(notifyListeners);
    cart = CartController(onChanged: (json) => this.settings.saveCart(json))
      ..restore(this.settings.savedCart);
    cart.addListener(
        notifyListeners); // the cart badges on Home, Menu and the tab bar follow the cart
    auth = AuthRepository(this.api);
    catalogue = CatalogueRepository(this.api);
    account = AccountRepository(this.api);
    orders = OrdersRepository(this.api);
    loyalty = LoyaltyRepository(this.api);
    inbox = InboxRepository(this.api);
    this.api.onSessionExpired = () => signOut(expired: true);
  }

  final ApiClient api;
  final TokenStore? tokenStore;
  final AppSettings settings;
  late final AuthRepository auth;
  late final CatalogueRepository catalogue;
  late final AccountRepository account;
  late final OrdersRepository orders;
  late final LoyaltyRepository loyalty;
  late final InboxRepository inbox;
  late final CartController cart;

  Customer? customer;

  /// The sales point the customer is ordering from (the cart belongs to it); null until one is chosen or scanned.
  SalesPoint? salesPoint;
  bool sessionExpired = false;
  Set<String> _favourites = {};

  /// Unread notifications (the bell's badge).
  int unreadNotifications = 0;

  static const _resumeGap = Duration(seconds: 30);
  DateTime? _lastResume;

  /// The token of a session that could not be checked because the network was down at start; retried on resume.
  String? _pendingToken;

  /// Changes when an order changes (a push arrived, or the customer acted), so order lists reload.
  int ordersVersion = 0;

  /// Changes when points or the wallet change (a redemption, an order that earned points), so the Rewards screens reload.
  int loyaltyVersion = 0;

  void loyaltyChanged() {
    loyaltyVersion++;
    notifyListeners();
  }

  void ordersChanged() {
    ordersVersion++;
    notifyListeners();
  }

  /// True once this phone is registered for push notifications.
  bool pushRegistered = false;

  /// Called first on sign-out, so the phone stops receiving this person's notifications.
  /// [expired] says the session already ended, so the server can no longer be asked.
  void Function({bool expired})? beforeSignOut;

  /// Called after signing out every other device, which makes the server forget all of the person's phones: this one registers again.
  VoidCallback? afterTokenReplaced;

  bool get signedIn => customer != null;

  /// Chooses where the customer orders from. Another sales point starts an empty cart.
  void selectSalesPoint(SalesPoint point) {
    salesPoint = point;
    cart.bindTo(point.id, point.name);
    settings.rememberSalesPoint(point);
    notifyListeners();
  }

  /// A sign-in step succeeded: keep the token and load what the app shows.
  Future<void> startSession(SignedIn step) async {
    api.token = step.token;
    tokenStore?.write(step.token);
    customer = step.customer;
    _pendingToken = null;
    cart.adopt(step.customer.id);
    sessionExpired = false;
    notifyListeners();
    _loadAccountData();
  }

  /// Signs the customer back in from the token kept on this phone, if it is still valid. The saved cart goes to that
  /// account; without a session an account's cart is dropped, but a guest cart stays. A network failure keeps both.
  Future<void> restoreSession() async {
    final saved = await tokenStore?.read();
    if (saved == null) {
      cart.dropAccountCart();
    } else {
      await _signInWith(saved);
    }
    await _restoreSalesPoint();
    notifyListeners();
  }

  /// Tries the token again. Offline at start the token is kept (not signed out), so this is where the session comes back.
  Future<void> _signInWith(String token) async {
    api.token = token;
    try {
      customer = await account.me();
      _pendingToken = null;
      cart.adopt(customer!.id);
      _loadAccountData();
    } catch (e) {
      api.token = null;
      customer = null;
      sessionExpired = false;
      if (e is ApiException && e.isNetwork) {
        _pendingToken = token;
      } else {
        _pendingToken = null;
        tokenStore?.clear();
        cart.dropAccountCart();
      }
    }
  }

  /// The phone came back to the app: sign back in if the network was down at start, then look again for news.
  /// Looks are throttled, so quick flips between screens and apps do not call the server each time.
  Future<void> resumed({DateTime? now}) async {
    final at = now ?? DateTime.now();
    final last = _lastResume;
    if (last != null && at.difference(last) < _resumeGap) return;
    _lastResume = at;
    final pending = _pendingToken;
    if (pending != null && !signedIn) {
      await _signInWith(pending);
      notifyListeners();
    }
    if (signedIn) {
      refreshUnread();
      ordersChanged();
      loyaltyChanged();
    }
  }

  /// The sales point of a saved cart is loaded again, so checkout and the menu know where the cart is for.
  Future<void> _restoreSalesPoint() async {
    final id = cart.salesPointId;
    if (id == null || salesPoint != null) return;
    try {
      salesPoint = await catalogue.salesPoint(id);
    } catch (_) {
      // offline: the cart waits; choosing the sales point again restores it
    }
  }

  void _loadAccountData() {
    refreshUnread();
    _mergeGuestFavourites().then((_) => account.favouriteIds()).then((ids) {
      _favourites = ids;
      notifyListeners();
    }).catchError((_) {});
  }

  /// Hearts given before signing in are added to the account, then forgotten on the phone. One that fails stays for next time.
  Future<void> _mergeGuestFavourites() async {
    final guest = settings.guestFavourites;
    if (guest.isEmpty) return;
    final left = {...guest};
    for (final id in guest) {
      try {
        await account.addFavourite(id);
        left.remove(id);
      } catch (_) {
        // kept on the phone and tried again at the next sign-in
      }
    }
    await settings.setGuestFavourites(left);
  }

  void replaceToken(String token) {
    api.token = token;
    tokenStore?.write(token);
    afterTokenReplaced?.call();
  }

  void signOut({bool expired = false}) {
    beforeSignOut?.call(expired: expired);
    pushRegistered = false;
    api.token = null;
    tokenStore?.clear();
    customer = null;
    _pendingToken = null;
    _favourites = {};
    unreadNotifications = 0;
    cart.reset();
    salesPoint = null;
    sessionExpired = expired;
    notifyListeners();
  }

  Future<void> reloadProfile() async {
    customer = await account.me();
    notifyListeners();
  }

  Future<void> refreshUnread() async {
    if (!signedIn) return;
    try {
      unreadNotifications = await account.unreadCount();
      notifyListeners();
    } catch (_) {
      // the badge is a convenience: never let it break a screen
    }
  }

  bool isFavourite(String productId) => signedIn
      ? _favourites.contains(productId)
      : settings.guestFavourites.contains(productId);

  /// Changes whenever a heart is added or removed, so the favourites list reloads.
  int get favouriteCount => _favourites.length;

  /// Hearts or un-hearts a product; the heart changes at once and goes back if the server refuses.
  /// A guest's hearts are kept on the phone until they sign in.
  Future<void> toggleFavourite(String productId) async {
    if (!signedIn) {
      final guest = settings.guestFavourites;
      guest.contains(productId)
          ? guest.remove(productId)
          : guest.add(productId);
      await settings.setGuestFavourites(guest);
      return;
    }
    final was = isFavourite(productId);
    was ? _favourites.remove(productId) : _favourites.add(productId);
    notifyListeners();
    try {
      was
          ? await account.removeFavourite(productId)
          : await account.addFavourite(productId);
    } catch (e) {
      was ? _favourites.add(productId) : _favourites.remove(productId);
      notifyListeners();
      rethrow;
    }
  }
}
