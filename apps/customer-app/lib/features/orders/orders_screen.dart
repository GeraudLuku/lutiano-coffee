import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../shell/main_shell.dart';
import 'order_detail_screen.dart';
import 'order_widgets.dart';

/// My orders, as in the design: a header with a search, four groups (all, pending, completed, cancelled) and a card per order.
/// Open orders show their progress on the card. Search filters the orders loaded so far, by reference or sales point.
class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  String? _group;
  bool _searching = false;
  String _query = '';

  bool _matches(Order o) {
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return true;
    return o.reference.toLowerCase().contains(q) ||
        o.operationName.toLowerCase().contains(q);
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final l = context.l10n;
    final c = context.coreL10n;
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: PagedListView<Order>(
          key: ValueKey('orders-$_group'),
          refreshKey: app.ordersVersion,
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          fetch: (page, size) =>
              app.orders.page(group: _group, page: page, size: size),
          header: (context, controller) =>
              Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            _OrdersHeader(
              searching: _searching,
              onSearch: () => setState(() {
                _searching = !_searching;
                if (!_searching) _query = '';
              }),
            ),
            if (_searching)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: TextField(
                  autofocus: true,
                  onChanged: (v) => setState(() => _query = v),
                  decoration: InputDecoration(
                      hintText: l.searchOrders,
                      prefixIcon: const Icon(Icons.search)),
                ),
              ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(children: [
                for (final g in <(String?, String, IconData)>[
                  (null, c.all, Icons.layers_outlined),
                  ('PENDING', l.filterPending, Icons.schedule),
                  ('COMPLETED', l.filterCompleted, Icons.check_circle_outline),
                  ('CANCELLED', l.filterCancelled, Icons.cancel_outlined),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: _GroupChip(
                      icon: g.$3,
                      label: g.$2,
                      selected: _group == g.$1,
                      onTap: () => setState(() => _group = g.$1),
                    ),
                  ),
              ]),
            ),
            const SizedBox(height: 14),
            if (_query.isNotEmpty &&
                controller.items.isNotEmpty &&
                !controller.items.any(_matches))
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(l.noMatchingOrders,
                    style: TextStyle(color: context.tokens.muted)),
              ),
          ]),
          empty: EmptyState(
              icon: Icons.receipt_long_outlined,
              title: l.noOrdersYet,
              message: l.noOrdersMessage,
              action: FilledButton(
                  onPressed: () => MainShell.goTo(context, MainShell.menu),
                  child: Text(l.browseMenu))),
          itemBuilder: (context, o, _, __) {
            // a row that does not match the search takes no room at all
            if (!_matches(o)) return const SizedBox.shrink();
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _OrderCard(
                order: o,
                onTap: () => Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) => OrderDetailScreen(orderId: o.id))),
              ),
            );
          },
        ),
      ),
    );
  }
}

/// The title, its subtitle and the round search button.
class _OrdersHeader extends StatelessWidget {
  const _OrdersHeader({required this.searching, required this.onSearch});
  final bool searching;
  final VoidCallback onSearch;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final t = context.tokens;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(children: [
        Expanded(
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(l.myOrders,
                style:
                    const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
            const SizedBox(height: 2),
            Text(l.trackYourOrders, style: TextStyle(color: t.muted)),
          ]),
        ),
        Material(
          color: t.surface,
          shape: const CircleBorder(),
          elevation: 2,
          shadowColor: const Color(0x22000000),
          child: IconButton(
            tooltip: l.searchOrders,
            icon: Icon(searching ? Icons.close : Icons.search, color: t.ink),
            onPressed: onSearch,
          ),
        ),
      ]),
    );
  }
}

/// One group, as a pill: yellow when selected, with its icon.
class _GroupChip extends StatelessWidget {
  const _GroupChip(
      {required this.icon,
      required this.label,
      required this.selected,
      required this.onTap});
  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final ink = selected ? t.onAccent : t.ink;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? t.accent : t.surface,
        shape: StadiumBorder(
            side: BorderSide(color: selected ? Colors.transparent : t.line)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Icon(icon, size: 18, color: ink),
              const SizedBox(width: 6),
              Text(label,
                  style: TextStyle(
                      color: ink, fontWeight: FontWeight.w700, fontSize: 14)),
            ]),
          ),
        ),
      ),
    );
  }
}

/// An order on the list: its first product's photo, reference, sales point, date, total and status. An open order also shows
/// its progress, on a tinted card.
class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, required this.onTap});
  final Order order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final o = order;
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      color: o.status.isOpen ? t.accentSoft : null,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _Photo(url: o.imageUrl, more: o.itemsPreview.length - 1),
          const SizedBox(width: 12),
          Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(o.reference,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                      fontWeight: FontWeight.w800, fontSize: 15)),
              const SizedBox(height: 6),
              Row(children: [
                Icon(Icons.place_outlined, size: 16, color: t.muted),
                const SizedBox(width: 4),
                Expanded(
                    child: Text(o.operationName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(color: t.muted, fontSize: 13.5))),
              ]),
              const SizedBox(height: 2),
              Text(dateTime(o.placedAt),
                  style: TextStyle(color: t.muted, fontSize: 12.5)),
            ]),
          ),
          const SizedBox(width: 8),
          Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text(xaf(o.totalXaf),
                style:
                    const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
            const SizedBox(height: 8),
            orderStatusChip(context, o.status),
          ]),
        ]),
        if (o.status.isOpen) ...[
          Divider(height: 28, color: t.line),
          OrderProgress(status: o.status),
        ],
      ]),
    );
  }
}

/// The first product's photo, with "+N" when the order holds more products.
class _Photo extends StatelessWidget {
  const _Photo({required this.url, required this.more});
  final String? url;
  final int more;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return SizedBox(
      width: 84,
      height: 84,
      child: Stack(children: [
        Positioned.fill(child: ProductImage(url: url, size: 84, radius: 14)),
        if (more > 0)
          Positioned(
            right: 4,
            bottom: 4,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                  color: t.ink, borderRadius: BorderRadius.circular(8)),
              child: Text('+$more',
                  style: TextStyle(
                      color: t.surface,
                      fontSize: 11,
                      fontWeight: FontWeight.w800)),
            ),
          ),
      ]),
    );
  }
}
