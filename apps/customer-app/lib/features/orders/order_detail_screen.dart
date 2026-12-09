import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../cart/cart_screen.dart';
import 'order_widgets.dart';
import 'pickup_widgets.dart';
import 'reorder_cart.dart';

/// One order: where it stands, what was ordered, the receipt, buy again, and cancelling while it is still new.
class OrderDetailScreen extends StatefulWidget {
  const OrderDetailScreen({super.key, required this.orderId});
  final String orderId;

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen>
    with SubmitState<OrderDetailScreen> {
  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.orderDetails)),
      body: AsyncView<Order>(
        key: ValueKey('order-${widget.orderId}'),
        refreshKey: app.ordersVersion,
        load: () => app.orders.get(widget.orderId),
        builder: (context, o, _) =>
            ListView(padding: const EdgeInsets.all(16), children: [
          Row(children: [
            Expanded(
                child: Text(o.reference,
                    style: const TextStyle(
                        fontSize: 20, fontWeight: FontWeight.w800))),
            orderStatusChip(context, o.status),
          ]),
          const SizedBox(height: 4),
          Text('${o.operationName} · ${dateTime(o.placedAt)}',
              style: TextStyle(color: context.tokens.muted)),
          if (o.reason != null &&
              o.reason!.isNotEmpty &&
              (o.status == OrderStatus.rejected)) ...[
            SizedBox(height: 10),
            InfoNote(o.reason!, tone: StatusTone.danger),
          ],
          if (o.status == OrderStatus.placed && o.acceptBy != null) ...[
            const SizedBox(height: 10),
            AcceptCountdown(until: o.acceptBy!),
          ],
          if (o.pickupCode != null &&
              (o.status == OrderStatus.accepted ||
                  o.status == OrderStatus.ready)) ...[
            const SizedBox(height: 10),
            PickupCodeCard(code: o.pickupCode!),
          ],
          SectionLabel(l.items),
          AppCard(
            child: Column(children: [
              for (final line in o.lines)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${line.quantity}×  ',
                            style:
                                const TextStyle(fontWeight: FontWeight.w800)),
                        Expanded(
                            child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                              Text(line.name,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w700)),
                              if (line.addons.isNotEmpty)
                                Text('+ ${line.addons.join(', ')}',
                                    style: TextStyle(
                                        color: context.tokens.muted,
                                        fontSize: 12.5)),
                            ])),
                        Text(xaf(line.totalXaf)),
                      ]),
                ),
              const Divider(),
              InfoRow(l.total, xaf(o.totalXaf), bold: true),
              InfoRow(l.paymentMethod, l.cashAtSalesPoint),
              if (o.note != null && o.note!.isNotEmpty)
                InfoRow(l.noteForTheSeller, o.note!),
            ]),
          ),
          SectionLabel(l.orderTracking),
          AppCard(child: OrderTimeline(steps: o.timeline)),
          const SizedBox(height: 16),
          if (error != null) ErrorBanner(error!),
          if (o.status == OrderStatus.collected)
            OutlinedButton.icon(
                icon: const Icon(Icons.receipt_outlined),
                label: Text(l.viewReceipt),
                onPressed: () => openPdf(context,
                    fetch: () => app.orders.receiptPdf(o.id),
                    fileName: 'lutiano-${o.reference}.pdf',
                    preparing: l.preparingReceipt)),
          OutlinedButton.icon(
              icon: const Icon(Icons.replay),
              label: Text(l.buyAgain),
              onPressed: busy ? null : () => _buyAgain(o)),
          if (o.status == OrderStatus.placed)
            TextButton(
                style: TextButton.styleFrom(
                    foregroundColor: context.tokens.danger),
                onPressed: busy ? null : () => _cancel(o),
                child: Text(l.cancelOrder)),
        ]),
      ),
    );
  }

  Future<void> _cancel(Order o) async {
    final l = context.l10n;
    final ok = await showConfirmSheet(context,
        icon: Icons.event_busy_outlined,
        title: l.cancelOrderQuestion,
        body: l.cancelOrderMessage,
        confirmLabel: l.cancelOrder,
        cancelLabel: l.keepOrder,
        destructive: true);
    if (!ok || !mounted) return;
    final app = AppScope.read(context);
    final done = await submit(() => app.orders.cancel(o.id));
    if (done) app.ordersChanged();
  }

  Future<void> _buyAgain(Order o) async {
    final app = AppScope.read(context);
    final nav = Navigator.of(context);
    var added = false;
    final ok = await submit(() async {
      added = await addOrderToCart(context, app,
          orderId: o.id, operationId: o.operationId);
    });
    if (ok && added && mounted) {
      await nav.push(MaterialPageRoute(builder: (_) => const CartScreen()));
    }
  }
}
