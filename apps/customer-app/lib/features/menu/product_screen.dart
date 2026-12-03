import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../../state/cart_controller.dart';
import '../auth/guest.dart';
import '../cart/cart_screen.dart';
import '../cart/switch_sales_point.dart';

/// One product: photo, description, size, add-ons and quantity, then "Add to cart".
class ProductScreen extends StatefulWidget {
  const ProductScreen({super.key, required this.item});
  final MenuItem item;

  @override
  State<ProductScreen> createState() => _ProductScreenState();
}

class _ProductScreenState extends State<ProductScreen> {
  late ProductSize? _size =
      widget.item.sizeRequired ? null : widget.item.sizes.firstOrNull;
  final Set<String> _addons = {};
  int _quantity = 1;

  MenuItem get item => widget.item;

  CartLine get _line => CartLine.of(item,
      size: _size,
      addons: item.addons.where((a) => _addons.contains(a.id)).toList(),
      quantity: _quantity);

  Future<void> _add() async {
    final app = AppScope.read(context);
    if (app.salesPoint == null && await pickSalesPoint(context, app) == null) {
      return;
    }
    if (!mounted) return;
    final line = _line;
    app.cart.add(line);
    if (!mounted) return;
    final l = context.l10n;
    showMessage(context, l.addedToCartMessage(item.name),
        actionLabel: l.viewCart(app.cart.count),
        onAction: () => Navigator.of(context)
            .push(MaterialPageRoute(builder: (_) => const CartScreen())));
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final app = AppScope.of(context);
    final fav = app.isFavourite(item.id);
    final needsSize = item.hasSizes && _size == null;
    return Scaffold(
      appBar: AppBar(title: Text(item.name), actions: [
        IconButton(
          tooltip: fav ? l.removeFromFavourites : l.addToFavourites,
          icon: Icon(fav ? Icons.favorite : Icons.favorite_border,
              color: fav ? context.tokens.danger : null),
          onPressed: () => toggleFavouriteOrSignIn(context, app, item.id),
        ),
      ]),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        SizedBox(
            height: 280, child: DetailPhoto(url: item.imageUrl, radius: 16)),
        const SizedBox(height: 14),
        Row(children: [
          Expanded(
              child: Text(item.name,
                  style: const TextStyle(
                      fontSize: 22, fontWeight: FontWeight.w800))),
          Text(
              needsSize
                  ? l.fromPrice(xaf(item.priceXaf))
                  : xaf(_size?.priceXaf ?? item.priceXaf),
              style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: context.tokens.warning)),
        ]),
        if (item.description != null && item.description!.isNotEmpty) ...[
          const SizedBox(height: 6),
          Text(item.description!)
        ],
        if (!item.available) ...[
          SizedBox(height: 10),
          InfoNote(l.unavailableHere,
              icon: Icons.info_outline, tone: StatusTone.danger)
        ],
        if (item.hasSizes) ...[
          SectionLabel(l.size),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final s in item.sizes)
              ChoiceChip(
                  label: Text('${s.name} · ${xaf(s.priceXaf)}'),
                  selected: _size?.id == s.id,
                  selectedColor: context.tokens.accent,
                  showCheckmark: false,
                  onSelected: (_) => setState(() => _size = s)),
          ]),
        ],
        if (item.addons.isNotEmpty) ...[
          SectionLabel(l.addOnsOptional),
          for (final a in item.addons)
            CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              value: _addons.contains(a.id),
              onChanged: (v) => setState(
                  () => v == true ? _addons.add(a.id) : _addons.remove(a.id)),
              title: Row(children: [
                if (a.imageUrl != null) ...[
                  ProductImage(url: a.imageUrl, size: 40, radius: 8),
                  const SizedBox(width: 10),
                ],
                Expanded(child: Text(a.name)),
              ]),
              secondary: Text('+${xaf(a.priceXaf)}',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
            ),
        ],
        const SizedBox(height: 80),
      ]),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(children: [
            QuantityStepper(
                value: _quantity,
                onMinus:
                    _quantity > 1 ? () => setState(() => _quantity--) : null,
                onPlus: () => setState(() => _quantity++)),
            const SizedBox(width: 12),
            Expanded(
                child: FilledButton(
                    onPressed: item.available && !needsSize ? _add : null,
                    // one line: the label shrinks to the button's width instead of wrapping
                    child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                            needsSize
                                ? l.chooseSizeToAdd
                                : l.addToCartPrice(xaf(_line.totalXaf)),
                            maxLines: 1,
                            softWrap: false)))),
          ]),
        ),
      ),
    );
  }
}
