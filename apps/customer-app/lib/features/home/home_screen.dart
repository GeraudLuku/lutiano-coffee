import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../auth/guest.dart';
import '../scan/sales_point_card.dart';
import '../scan/sales_point_screen.dart';
import '../cart/cart_screen.dart';
import '../menu/category_tile.dart';
import '../menu/menu_screen.dart';
import '../notifications/notifications_screen.dart';
import '../menu/menu_widgets.dart';
import '../menu/product_screen.dart';
import '../menu/search_screen.dart';
import '../orders/order_detail_screen.dart';
import '../orders/order_widgets.dart';
import '../profile/profile_widgets.dart';
import '../scan/sales_point_banner.dart';
import '../scan/sales_points_screen.dart';
import '../scan/scan_flow.dart';
import '../shell/main_shell.dart';
import 'order_again.dart';

/// Home: a greeting, search, the order in progress and the points (signed in), scan to order, categories, order again, popular
/// products and the sales points visited lately.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final l = context.l10n;
    final me = app.customer;
    final recent = app.settings.recentSalesPoints;
    return Scaffold(
      body: SafeArea(
        child: AsyncView<
            ({
              List<MenuCategory> categories,
              List<MenuItem> popular,
              List<Order> lastOrders,
              LoyaltyOverview? points,
              Map<String, bool> open
            })>(
          key: ValueKey('home-${me?.id ?? 'guest'}'),
          refreshKey: Object.hash(app.ordersVersion, app.loyaltyVersion),
          load: () async {
            final results = await Future.wait([
              app.catalogue.categories(),
              app.catalogue.products(size: 6),
              me == null
                  ? Future.value(const Paged<Order>(
                      items: [], page: 1, pages: 0, total: 0))
                  : app.orders.page(size: 3),
              me == null
                  ? Future<LoyaltyOverview?>.value(null)
                  // the points card is a bonus: Home still opens if it cannot load
                  : app.loyalty
                      .overview()
                      .then<LoyaltyOverview?>((o) => o, onError: (_) => null),
            ]);
            final open = <String, bool>{};
            for (final p in recent) {
              try {
                open[p['id']!] =
                    (await app.catalogue.salesPoint(p['id']!)).openNow;
              } catch (_) {
                // the card still shows without its open status
              }
            }
            return (
              categories: results[0] as List<MenuCategory>,
              popular: (results[1] as Paged<MenuItem>).items,
              lastOrders: (results[2] as Paged<Order>).items,
              points: results[3] as LoyaltyOverview?,
              open: open,
            );
          },
          builder: (context, data, _) =>
              ListView(padding: EdgeInsets.all(16), children: [
            Row(children: [
              CustomerAvatar(customer: me),
              const SizedBox(width: 12),
              Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                    Text(me == null ? l.welcomeGuest : l.hello(me.firstName),
                        style: const TextStyle(
                            fontSize: 20, fontWeight: FontWeight.w800)),
                    Text(l.coffeeLover,
                        style: TextStyle(color: context.tokens.muted)),
                  ])),
              IconButton(
                  tooltip: l.notifications,
                  onPressed: () => app.signedIn
                      ? Navigator.of(context).push(MaterialPageRoute(
                          builder: (_) => const NotificationsScreen()))
                      : openSignIn(context),
                  icon: Badge(
                      isLabelVisible: app.unreadNotifications > 0,
                      label: Text('${app.unreadNotifications}'),
                      child: const Icon(Icons.notifications_none))),
              IconButton(
                  tooltip: l.cart,
                  onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => const CartScreen())),
                  icon: Badge(
                      isLabelVisible: app.cart.count > 0,
                      label: Text('${app.cart.count}'),
                      child: const Icon(Icons.shopping_bag_outlined))),
            ]),
            const SizedBox(height: 16),
            _SearchBar(
                onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const SearchScreen()))),
            const SizedBox(height: 12),
            if (data.lastOrders.any((o) => o.status.isOpen)) ...[
              _ActiveOrderCard(
                  order: data.lastOrders.firstWhere((o) => o.status.isOpen)),
              const SizedBox(height: 12),
            ],
            if (data.points != null) ...[
              _PointsCard(points: data.points!.balance),
              const SizedBox(height: 12),
            ],
            const SalesPointBanner(),
            SizedBox(height: 12),
            AppCard(
              color: context.tokens.brand,
              onTap: () => scanSalesPoint(context),
              child: Row(children: [
                // the card is brand-coloured, and in dark mode brand and accent are the same yellow
                Icon(Icons.qr_code_scanner,
                    color: context.tokens.onBrand, size: 34),
                const SizedBox(width: 14),
                Expanded(
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                      Text(l.scanToOrder,
                          style: TextStyle(
                              color: context.tokens.onBrand,
                              fontWeight: FontWeight.w800,
                              fontSize: 17)),
                      Text(l.scanToOrderHint,
                          style: TextStyle(color: context.tokens.onBrandMuted)),
                    ])),
                Icon(Icons.chevron_right, color: context.tokens.onBrand),
              ]),
            ),
            const SizedBox(height: 8),
            Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                    onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute(
                            builder: (_) => const SalesPointsScreen())),
                    icon: const Icon(Icons.storefront_outlined),
                    label: Text(l.findASalesPoint))),
            if (data.categories.isNotEmpty) ...[
              SectionLabel(l.categories),
              SizedBox(
                height: CategoryTile.heightOf(context),
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: data.categories.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (context, i) {
                    final c = data.categories[i];
                    return CategoryTile(
                        category: c,
                        onTap: () => Navigator.of(context).push(
                            MaterialPageRoute(
                                builder: (_) => MenuScreen(
                                    initialCategory: c.name,
                                    standalone: true))));
                  },
                ),
              ),
            ],
            if (data.lastOrders.isNotEmpty) ...[
              SectionLabel(l.orderAgain,
                  trailing: TextButton(
                      onPressed: () =>
                          MainShell.goTo(context, MainShell.orders),
                      child: Text(l.seeAll))),
              SizedBox(
                height: MediaQuery.textScalerOf(context).scale(250),
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: data.lastOrders.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 12),
                  itemBuilder: (context, i) => SizedBox(
                      width: 170,
                      child: OrderAgainCard(order: data.lastOrders[i])),
                ),
              ),
            ],
            if (data.popular.isNotEmpty) ...[
              SectionLabel(l.popularDrinks,
                  trailing: TextButton(
                      onPressed: () => MainShell.goTo(context, MainShell.menu),
                      child: Text(l.seeAll))),
              SizedBox(
                height: MediaQuery.textScalerOf(context).scale(190),
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: data.popular.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 12),
                  itemBuilder: (context, i) {
                    final item = data.popular[i];
                    return SizedBox(
                        width: 150,
                        child: MenuCard(
                            item: item,
                            onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                    builder: (_) =>
                                        ProductScreen(item: item)))));
                  },
                ),
              ),
            ],
            if (recent.isNotEmpty) ...[
              SectionLabel(l.recentSalesPoints),
              for (final p in recent)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: SalesPointCard(
                    name: p['name'] ?? '',
                    place: p['place'] ?? '',
                    imageUrl:
                        (p['imageUrl'] ?? '').isEmpty ? null : p['imageUrl'],
                    openNow: data.open[p['id']],
                    onTap: () => Navigator.of(context).push(MaterialPageRoute(
                        builder: (_) =>
                            SalesPointScreen(salesPointId: p['id']!))),
                  ),
                ),
            ],
          ]),
        ),
      ),
    );
  }
}

/// Looks like a search field; opens the search screen.
class _SearchBar extends StatelessWidget {
  const _SearchBar({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        child: Material(
          color: context.tokens.surfaceMuted,
          borderRadius: BorderRadius.circular(14),
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
              child: Row(children: [
                Icon(Icons.search, color: context.tokens.muted),
                const SizedBox(width: 10),
                Expanded(
                    child: Text(context.l10n.searchProducts,
                        style: TextStyle(color: context.tokens.muted))),
              ]),
            ),
          ),
        ),
      );
}

/// The signed-in customer's points, a tap away from the Rewards tab.
class _PointsCard extends StatelessWidget {
  const _PointsCard({required this.points});
  final int points;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return AppCard(
      color: context.tokens.accentSoft,
      onTap: () => MainShell.goTo(context, MainShell.rewards),
      child: Row(children: [
        Icon(Icons.stars_rounded, size: 36, color: context.tokens.ink),
        const SizedBox(width: 12),
        Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(l.yourPoints, style: TextStyle(color: context.tokens.muted)),
          Text(l.pointsValue(points),
              style:
                  const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
          Text(l.pointsCardHint,
              style: TextStyle(color: context.tokens.muted, fontSize: 12.5)),
        ])),
        Icon(Icons.chevron_right, color: context.tokens.ink),
      ]),
    );
  }
}

/// The order being prepared right now: where it is, its progress and what happens next.
class _ActiveOrderCard extends StatelessWidget {
  const _ActiveOrderCard({required this.order});
  final Order order;

  @override
  Widget build(BuildContext context) => AppCard(
        onTap: () => Navigator.of(context).push(MaterialPageRoute(
            builder: (_) => OrderDetailScreen(orderId: order.id))),
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Expanded(
                child: Text(context.l10n.orderInProgress,
                    style: const TextStyle(fontWeight: FontWeight.w800))),
            orderStatusChip(context, order.status),
          ]),
          Text('${order.operationName} · ${order.reference}',
              style: TextStyle(color: context.tokens.muted, fontSize: 12.5)),
          const SizedBox(height: 12),
          OrderProgress(status: order.status),
          const SizedBox(height: 8),
          Text(orderStepMessage(context, order.status),
              style: TextStyle(color: context.tokens.muted)),
        ]),
      );
}
