import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../cart/cart_screen.dart';
import '../orders/reorder_cart.dart';

/// One of the last orders, with what it held and a button to put it in the cart again at today's prices.
class OrderAgainCard extends StatefulWidget {
  const OrderAgainCard({super.key, required this.order});
  final Order order;

  @override
  State<OrderAgainCard> createState() => _OrderAgainCardState();
}

class _OrderAgainCardState extends State<OrderAgainCard>
    with SubmitState<OrderAgainCard> {
  Future<void> _buyAgain() async {
    final app = AppScope.read(context);
    final nav = Navigator.of(context);
    var added = false;
    final ok = await submit(() async {
      added = await addOrderToCart(context, app,
          orderId: widget.order.id, operationId: widget.order.operationId);
    });
    if (ok && added && mounted) {
      await nav.push(MaterialPageRoute(builder: (_) => const CartScreen()));
    }
  }

  @override
  Widget build(BuildContext context) {
    final o = widget.order;
    final l = context.l10n;
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
            child: SizedBox(
                width: double.infinity,
                child: ProductImage(url: o.imageUrl, radius: 12))),
        Padding(
          padding: const EdgeInsets.fromLTRB(10, 8, 10, 0),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(o.operationName,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w800)),
            if (o.itemsPreview.isNotEmpty)
              Text(o.itemsPreview.join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      color: context.tokens.muted, fontSize: 12.5)),
            Text(xaf(o.totalXaf),
                style: const TextStyle(fontWeight: FontWeight.w700)),
          ]),
        ),
        Align(
            alignment: Alignment.centerRight,
            child: TextButton(
                onPressed: busy ? null : _buyAgain, child: Text(l.buyAgain))),
      ]),
    );
  }
}
