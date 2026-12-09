import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import 'menu_widgets.dart';
import 'product_screen.dart';

/// The lazily loaded list of menu items for the menu screen and the search screen: the menu of the chosen sales point (with
/// what is available there now), or of the whole menu when none is chosen. Tapping one opens it.
class MenuItemList extends StatelessWidget {
  const MenuItemList({
    super.key,
    required this.query,
    required this.emptyIcon,
    this.category,
  });

  final String query;
  final String? category;
  final IconData emptyIcon;

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final l = context.l10n;
    final point = app.salesPoint;
    return PagedListView<MenuItem>(
      key: ValueKey('items-${point?.id}-$category-$query'),
      fetch: (page, size) => point == null
          ? app.catalogue
              .products(category: category, q: query, page: page, size: size)
          : app.catalogue.productsAt(point.id,
              category: category, q: query, page: page, size: size),
      empty: EmptyState(
          icon: emptyIcon,
          title: l.noProductsFound,
          message: l.tryAnotherSearch),
      itemBuilder: (context, item, _, __) => MenuRow(
          item: item,
          onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => ProductScreen(item: item)))),
    );
  }
}
