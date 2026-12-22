import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_state.dart';
import '../../state/cart_controller.dart';
import '../scan/sales_points_screen.dart';

/// Choosing another sales point, or re-ordering from one, empties the cart, so with items in it the customer confirms first.
/// Resolves to true when the sales point may change: there is nothing to lose, or the customer agreed.
Future<bool> confirmSwitchSalesPoint(
    BuildContext context, CartController cart, SalesPoint to) {
  if (cart.isEmpty || cart.salesPointId == to.id) return Future.value(true);
  final l = context.l10n;
  final from = cart.salesPointName ?? '';
  return showConfirmSheet(context,
      icon: Icons.storefront_outlined,
      title: l.changeSalesPointTitle,
      body: l.changeSalesPointMessage(from, to.name),
      confirmLabel: l.changeSalesPointAction,
      cancelLabel: l.keepCurrentSalesPoint(from));
}

/// Lets the customer choose where to order (warning first when that empties the cart) and makes it the sales point.
/// With [having] only the sales points where that product is available are offered.
/// Resolves to the chosen sales point, or null when the customer backed out.
Future<SalesPoint?> pickSalesPoint(BuildContext context, AppState app,
    {MenuItem? having}) async {
  final chosen = await Navigator.of(context).push<SalesPoint>(MaterialPageRoute(
      builder: (_) => SalesPointsScreen(pick: true, having: having)));
  if (chosen == null ||
      !context.mounted ||
      !await confirmSwitchSalesPoint(context, app.cart, chosen)) {
    return null;
  }
  app.selectSalesPoint(chosen);
  return chosen;
}
