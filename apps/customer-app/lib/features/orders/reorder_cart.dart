import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_state.dart';
import '../../state/cart_controller.dart';
import '../cart/switch_sales_point.dart';

/// Puts the lines of an earlier order back in the cart, at today's prices, for its sales point. Lines no longer on sale are
/// left out (and the customer is told). Returns false when nothing could be added, or when the customer keeps their cart.
Future<bool> addOrderToCart(BuildContext context, AppState app,
    {required String orderId, required String operationId}) async {
  final l = context.l10n;
  final lines = await app.orders.reorder(orderId);
  final point = await app.catalogue.salesPoint(operationId);
  if (!context.mounted) return false;
  final available = lines.where((r) => r.available).toList();
  if (available.isEmpty) {
    showMessage(context, l.nothingToReorder, error: true);
    return false;
  }
  // reordering from another sales point replaces the cart, so ask first (same as changing the sales point)
  if (!await confirmSwitchSalesPoint(context, app.cart, point) ||
      !context.mounted) {
    return false;
  }
  app.selectSalesPoint(point);
  for (final r in available) {
    app.cart.add(CartLine(
        productId: r.productId,
        name: r.name,
        baseXaf: r.unitXaf - r.addons.fold(0, (s, a) => s + a.priceXaf),
        addons: r.addons,
        quantity: r.quantity));
  }
  if (available.length < lines.length && context.mounted) {
    showMessage(context, l.someItemsUnavailable);
  }
  return true;
}
