import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_scope.dart';
import '../cart/cart_screen.dart';
import '../scan/sales_point_banner.dart';
import 'menu_item_list.dart';

/// The menu: search and categories over a lazily loaded list. With a sales point chosen it is what that point has
/// now; otherwise the whole menu. [standalone] adds its own back arrow (when opened from Home).
class MenuScreen extends StatefulWidget {
  const MenuScreen({super.key, this.initialCategory, this.standalone = false});
  final String? initialCategory;
  final bool standalone;

  @override
  State<MenuScreen> createState() => _MenuScreenState();
}

class _MenuScreenState extends State<MenuScreen> {
  late String? _category = widget.initialCategory;
  String _query = '';
  List<String> _categories = const [];
  bool _categoriesFailed = false;

  @override
  void initState() {
    super.initState();
    _loadCategories();
  }

  /// The list works without the categories, so a failure only leaves them out until the list next loads (retry, pull to refresh).
  Future<void> _loadCategories() async {
    _categoriesFailed = false;
    try {
      final found = await AppScope.read(context).catalogue.categories();
      if (mounted) {
        setState(() => _categories = found.map((c) => c.name).toList());
      }
    } catch (_) {
      _categoriesFailed = true;
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: widget.standalone,
        title: Text(l.menu),
        actions: [
          IconButton(
              tooltip: l.cart,
              onPressed: () => Navigator.of(context)
                  .push(MaterialPageRoute(builder: (_) => const CartScreen())),
              icon: Badge(
                  isLabelVisible: app.cart.count > 0,
                  label: Text('${app.cart.count}'),
                  child: const Icon(Icons.shopping_bag_outlined))),
        ],
      ),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
          child: const SalesPointBanner(),
        ),
        SearchFilterBar(
          hint: l.searchMenu,
          categories: _categories,
          category: _category,
          onSearch: (q) => setState(() => _query = q),
          onCategory: (c) => setState(() => _category = c),
        ),
        Expanded(
          child: MenuItemList(
            query: _query,
            category: _category,
            emptyIcon: Icons.local_cafe_outlined,
            onLoaded: () {
              if (_categoriesFailed) _loadCategories();
            },
          ),
        ),
      ]),
    );
  }
}
