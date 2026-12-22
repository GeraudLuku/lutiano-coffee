import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../core/location.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../../state/app_state.dart';
import '../cart/switch_sales_point.dart';
import '../menu/product_screen.dart';
import '../shell/main_shell.dart';
import 'sales_point_status.dart';

/// A sales point: its photo at the top, what it is, whether it is open, how far away it is, what it sells (each item with its price
/// and whether it is available now), and "Order here".
class SalesPointScreen extends StatelessWidget {
  const SalesPointScreen({
    super.key,
    required this.salesPointId,
    this.preloaded,
    this.pick = false,
    this.distanceM,
  });
  final String salesPointId;
  final SalesPoint? preloaded;

  /// Returns the sales point to the screen that asked for one, instead of switching to the menu.
  final bool pick;

  /// Metres from the customer, when the list that opened this page knew it.
  final int? distanceM;

  /// Makes this the sales point to order from, then opens its menu. Asks first when the cart would be emptied.
  static Future<void> _orderHere(
      BuildContext context, AppState app, SalesPoint p) async {
    if (!await confirmSwitchSalesPoint(context, app.cart, p) ||
        !context.mounted) {
      return;
    }
    app.selectSalesPoint(p);
    Navigator.of(context).popUntil((r) => r.isFirst);
    MainShell.goTo(context, MainShell.menu);
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.read(context);
    // the back button sits over the photo; the bar is transparent so the photo runs up under it with no seam
    return Scaffold(
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        foregroundColor: Colors.white,
        elevation: 0,
      ),
      body: AsyncView<({SalesPoint point, List<MenuItem> items})>(
        load: () async {
          final point =
              preloaded ?? await app.catalogue.salesPoint(salesPointId);
          return (point: point, items: await _itemsAt(app));
        },
        builder: (context, data, _) =>
            _details(context, app, data.point, data.items),
      ),
    );
  }

  /// What this sales point sells, available or not. The menu row is optional, so a failure leaves it empty.
  Future<List<MenuItem>> _itemsAt(AppState app) async {
    try {
      final products = await app.catalogue.productsAt(salesPointId, size: 100);
      return products.items;
    } catch (_) {
      return const [];
    }
  }

  Widget _details(
      BuildContext context, AppState app, SalesPoint p, List<MenuItem> items) {
    final l = context.l10n;
    final t = context.tokens;
    final locale = Localizations.localeOf(context).toString();
    final distance = distanceM;
    final photoHeight =
        (MediaQuery.sizeOf(context).height * 0.34).clamp(220.0, 320.0);
    // the surface colour fills the whole body, so the sheet has no dark band under the last menu row
    return ColoredBox(
        color: t.surface,
        child: Column(children: [
          Expanded(
            child: ListView(padding: EdgeInsets.zero, children: [
              SizedBox(
                  height: photoHeight,
                  width: double.infinity,
                  child: DetailPhoto(url: p.imageUrl)),
              Container(
                decoration: BoxDecoration(
                  color: t.surface,
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(24)),
                ),
                padding: const EdgeInsets.fromLTRB(16, 20, 16, 24),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(p.name,
                          style: const TextStyle(
                              fontSize: 22, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 6),
                      Wrap(
                          spacing: 8,
                          runSpacing: 4,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Icon(Icons.local_cafe_outlined,
                                size: 16, color: t.brand),
                            Text(categoryLabel(context, p.category),
                                style: TextStyle(
                                    color: t.muted,
                                    fontWeight: FontWeight.w600)),
                            Text('·', style: TextStyle(color: t.muted)),
                            Text(salesPointStatus(context, p),
                                style: TextStyle(
                                    color: p.openNow ? t.success : t.danger,
                                    fontWeight: FontWeight.w700)),
                          ]),
                      if (p.place.isNotEmpty) ...[
                        const SizedBox(height: 10),
                        Row(children: [
                          Icon(Icons.place_outlined, size: 18, color: t.muted),
                          const SizedBox(width: 6),
                          Expanded(child: Text(p.place)),
                        ]),
                      ],
                      if (distance != null) ...[
                        const SizedBox(height: 6),
                        Row(children: [
                          Icon(Icons.directions_walk, size: 18, color: t.muted),
                          const SizedBox(width: 6),
                          Text(
                              '${DeviceLocation.distanceText(distance, locale)} (${l.walkMinutes(DeviceLocation.walkMinutes(distance))})'),
                        ]),
                      ],
                      if (p.description?.isNotEmpty ?? false) ...[
                        const SizedBox(height: 8),
                        Text(p.description!),
                      ],
                      if (items.isNotEmpty) ...[
                        SectionLabel(l.menuSection),
                        for (final item in items)
                          _ItemRow(item: item, open: !pick),
                      ],
                    ]),
              ),
            ]),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
              child: FilledButton.icon(
                style: FilledButton.styleFrom(
                    backgroundColor: t.accent,
                    foregroundColor: t.onAccent,
                    minimumSize: const Size.fromHeight(52)),
                onPressed: () {
                  if (pick) {
                    Navigator.of(context).pop(p);
                    return;
                  }
                  _orderHere(context, app, p);
                },
                icon: const Icon(Icons.shopping_cart_outlined),
                label: Text(pick ? l.selectThisSalesPoint : l.orderHere),
              ),
            ),
          ),
        ]));
  }
}

/// One thing sold here: its photo, name, price and, when it is not available right now, that it cannot be ordered. A tap opens the
/// product. While a store is being picked ([open] false) the row only shows what is sold, so the picker cannot open products.
class _ItemRow extends StatelessWidget {
  const _ItemRow({required this.item, this.open = true});
  final MenuItem item;
  final bool open;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final t = context.tokens;
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: open
          ? () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => ProductScreen(item: item)))
          : null,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox(
                width: 56,
                height: 56,
                child: ProductImage(url: item.imageUrl, radius: 0)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(item.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text(
                  item.sizes.length > 1
                      ? l.fromPrice(xaf(item.priceXaf))
                      : xaf(item.priceXaf),
                  style: TextStyle(color: t.muted, fontSize: 13)),
              if (!item.available)
                Text(l.unavailableHere,
                    style: TextStyle(color: t.danger, fontSize: 12)),
            ]),
          ),
          if (open) Icon(Icons.chevron_right, color: t.brand),
        ]),
      ),
    );
  }
}
