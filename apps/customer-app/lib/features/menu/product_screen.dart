import 'dart:async';

import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../../state/cart_controller.dart';
import '../auth/guest.dart';
import '../cart/cart_screen.dart';
import '../cart/switch_sales_point.dart';
import 'addon_details_sheet.dart';
import 'addon_group_section.dart';
import 'addon_group_strip.dart';

/// One product: photo, description, size, add-on groups and quantity, then "Add to cart", or a way to a sales point that has it.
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
  final Map<String, GlobalKey> _groupKeys = {};
  final ScrollController _scroll = ScrollController();
  final GlobalKey _scrollKey = GlobalKey();
  String? _flashGroup;
  Timer? _flashTimer;
  int _quantity = 1;

  /// Whether the chosen sales point has it now. Lists that do not know (Home, favourites) say yes, so it is checked on opening.
  late bool _available = widget.item.available;

  // the pinned group strip: shown once the first group has scrolled past, and highlighting the group in view
  bool _stripVisible = false;
  int _activeGroup = 0;

  MenuItem get item => widget.item;

  @override
  void dispose() {
    _flashTimer?.cancel();
    _scroll.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    Analytics.log('product_viewed', {'product_id': widget.item.id});
    // the API sends only free defaults, so pre-selecting one never adds a charge the customer did not choose
    for (final g in item.addonGroups) {
      if (g.defaultAddonId != null) _addons.add(g.defaultAddonId!);
    }
    _checkAvailable();
  }

  Future<void> _checkAvailable() async {
    final app = AppScope.read(context);
    final point = app.salesPoint;
    if (point == null) return;
    try {
      final here = await app.catalogue.productAt(point.id, item.id);
      // the customer may have picked another sales point meanwhile
      if (!mounted || app.salesPoint?.id != point.id) return;
      setState(() => _available = here.available);
    } on ApiException {
      // what the list said stands; the order itself is checked again
    }
  }

  /// Lets the customer choose among the sales points that have it. True once one is chosen.
  Future<bool> _pickWhereAvailable() async {
    final point =
        await pickSalesPoint(context, AppScope.read(context), having: item);
    if (point == null || !mounted) return false;
    setState(() => _available = true);
    return true;
  }

  CartLine get _line => CartLine.of(item,
      size: _size,
      addons: item.addons.where((a) => _addons.contains(a.id)).toList(),
      quantity: _quantity);

  AddonGroup? _groupOf(String addonId) => item.addonGroups
      .where((g) => g.addons.any((a) => a.id == addonId))
      .firstOrNull;

  /// Where a group's heading sits inside the scrolling page, or null when it is not laid out yet.
  double? _groupTop(RenderBox page, String groupId) {
    final box = _groupKeys[groupId]?.currentContext?.findRenderObject();
    if (box is! RenderBox || !box.attached) return null;
    return box.localToGlobal(Offset.zero, ancestor: page).dy;
  }

  /// Shows the strip once the first group has scrolled past, and highlights the last group whose heading has reached the top.
  void _onScroll() {
    final page = _scrollKey.currentContext?.findRenderObject();
    final groups = item.addonGroups;
    if (page is! RenderBox || groups.length < 2) return;
    final tops = [for (final g in groups) _groupTop(page, g.id)];
    final visible = tops.first != null && tops.first! < 0;
    // a group counts as in view once its heading reaches the upper part of the list, so the
    // last group lights up without the customer having to scroll all the way down
    final cutoff = page.size.height * 0.4;
    var active = 0;
    for (var i = 0; i < tops.length; i++) {
      final top = tops[i];
      if (top != null && top <= cutoff) active = i;
    }
    // at the very bottom the last group is in view, even when its heading cannot reach the top
    if (_scroll.hasClients &&
        _scroll.position.pixels >= _scroll.position.maxScrollExtent) {
      active = groups.length - 1;
    }
    if (visible != _stripVisible || active != _activeGroup) {
      setState(() {
        _stripVisible = visible;
        _activeGroup = active;
      });
    }
  }

  /// Scrolls so the chosen group's heading is at the top of the page.
  void _jumpTo(int index) {
    final context = _groupKeys[item.addonGroups[index].id]?.currentContext;
    if (context != null) {
      Scrollable.ensureVisible(context,
          duration: const Duration(milliseconds: 350), alignment: 0);
    }
    setState(() => _activeGroup = index);
  }

  /// Tapping a tile chooses it, or un-chooses it when it is already chosen.
  void _toggle(AddonGroup group, Addon addon) =>
      _select(group, addon, choose: !_addons.contains(addon.id));

  /// Applies a choice within [group]: a single-choice group swaps its add-on, and a group with a most-choices limit refuses more.
  void _select(AddonGroup group, Addon addon, {required bool choose}) {
    final ids = {for (final a in group.addons) a.id};
    if (!choose) {
      // a required single-choice group keeps its choice, so the customer always has one
      if (group.single && group.required) return;
      setState(() => _addons.remove(addon.id));
      return;
    }
    if (group.single) {
      setState(() => _addons
        ..removeAll(ids)
        ..add(addon.id));
      return;
    }
    final max = group.maxSelect;
    final chosen = _addons.where(ids.contains).length;
    if (max != null && chosen >= max) {
      showMessage(context, context.l10n.addonGroupFull(max, group.name));
      return;
    }
    setState(() => _addons.add(addon.id));
  }

  /// Opens an add-on's details; the sheet returns the new choice, which this screen then applies.
  Future<void> _showAddon(Addon addon) async {
    final app = AppScope.read(context);
    final chosen = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => AddonDetailsSheet(
          addon: addon,
          selected: _addons.contains(addon.id),
          drinks: drinksWithAddon(app, addon.id)),
    );
    if (chosen == null || !mounted) return;
    final group = _groupOf(addon.id);
    if (group == null) {
      setState(() => chosen ? _addons.add(addon.id) : _addons.remove(addon.id));
    } else {
      _select(group, addon, choose: chosen);
    }
  }

  /// The first required group that does not have enough choices yet.
  AddonGroup? _firstMissingRequired() {
    for (final g in item.addonGroups) {
      if (!g.required) continue;
      final chosen = g.addons.where((a) => _addons.contains(a.id)).length;
      if (chosen < g.minSelect) return g;
    }
    return null;
  }

  /// Scrolls to a required group the customer has not chosen from, highlights it and says what to do.
  void _revealGroup(AddonGroup group) {
    final context = _groupKeys[group.id]?.currentContext;
    if (context != null) {
      Scrollable.ensureVisible(context,
          duration: const Duration(milliseconds: 350), alignment: 0.1);
    }
    setState(() => _flashGroup = group.id);
    showMessage(this.context, this.context.l10n.addonChooseInGroup(group.name));
    _flashTimer?.cancel();
    _flashTimer = Timer(const Duration(seconds: 2), () {
      if (mounted) setState(() => _flashGroup = null);
    });
  }

  Future<void> _add() async {
    final missing = _firstMissingRequired();
    if (missing != null) {
      _revealGroup(missing);
      return;
    }
    final app = AppScope.read(context);
    if (app.salesPoint == null && !await _pickWhereAvailable()) return;
    if (!mounted) return;
    final line = _line;
    app.cart.add(line);
    Analytics.log('product_added_to_cart',
        {'product_id': item.id, 'quantity': line.quantity});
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
          onPressed: () => toggleHeart(context, app, item.id),
        ),
      ]),
      body: Column(children: [
        if (_stripVisible)
          AddonGroupStrip(
            names: [for (final g in item.addonGroups) g.name],
            active: _activeGroup,
            onTap: _jumpTo,
          ),
        Expanded(
            child: SingleChildScrollView(
          key: _scrollKey,
          controller: _scroll,
          padding: const EdgeInsets.all(16),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SizedBox(
                height: 280,
                child: DetailPhoto(url: item.imageUrl, radius: 16)),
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
            if (!_available) ...[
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
            for (final g in item.addonGroups)
              AddonGroupSection(
                key: _groupKeys.putIfAbsent(g.id, () => GlobalKey()),
                group: g,
                selected: _addons,
                highlighted: _flashGroup == g.id,
                onToggle: (a) => _toggle(g, a),
                onInfo: _showAddon,
              ),
            const SizedBox(height: 80),
          ]),
        )),
      ]),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            if (_line.addons.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(
                    l.addonsSummary(
                        _line.addons.map((a) => a.name).join(', '),
                        xaf(_line.addons
                            .fold<int>(0, (s, a) => s + a.priceXaf))),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(color: context.tokens.muted)),
              ),
            if (!_available)
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                    onPressed: _pickWhereAvailable,
                    icon: const Icon(Icons.storefront_outlined),
                    label: Text(l.findWhereAvailable)),
              )
            else
              Row(children: [
                QuantityStepper(
                    value: _quantity,
                    onMinus:
                        _quantity > 1 ? () => setState(() => _quantity--) : null,
                    onPlus: () => setState(() => _quantity++)),
                const SizedBox(width: 12),
                Expanded(
                    child: FilledButton(
                        onPressed: needsSize ? null : _add,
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
          ]),
        ),
      ),
    );
  }
}
