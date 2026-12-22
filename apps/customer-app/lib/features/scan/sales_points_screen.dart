import 'package:latlong2/latlong.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../core/location.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import 'sales_map.dart';
import 'sales_point_card.dart';
import 'sales_point_screen.dart';
import 'sales_point_status.dart';
import 'scan_flow.dart';

/// The sales points on a map, with a sheet of them under it: search, chips for nearby, open now, café and restaurant, and a filter
/// sheet. With [pick] a chosen point is returned to the screen that asked; with [having] only the points where that product is
/// available now are listed.
class SalesPointsScreen extends StatefulWidget {
  const SalesPointsScreen({super.key, this.pick = false, this.having});
  final bool pick;
  final MenuItem? having;

  @override
  State<SalesPointsScreen> createState() => _SalesPointsScreenState();
}

/// Where the sheet rests when it opens, and its smallest and largest sizes, as shares of the screen.
abstract final class _Sheet {
  static const start = 0.45, collapsed = 0.12, expanded = 0.95;
}

/// The middle of Douala: where the map starts when the customer's position is not known.
const _douala = LatLng(4.0511, 9.7679);

class _SalesPointsScreenState extends State<SalesPointsScreen> {
  String _query = '';
  String? _category;
  bool _openOnly = false;

  /// Sort by distance when the position is known; otherwise by name.
  bool _nearest = true;
  LocationAccess? _access;
  LatLng? _me;
  bool _offline = false;
  String? _selectedId;

  /// Changes whenever the list must be fetched again.
  int _revision = 0;

  /// The share of the screen the sheet covers, read by the map so the selection sits above the sheet.
  final _covered = ValueNotifier<double>(_Sheet.start);
  final _sheet = DraggableScrollableController();

  /// The list's scroll position, taken from the sheet's builder, so a new selection can start at the top of the list.
  ScrollController? _listScroll;

  @override
  void initState() {
    super.initState();
    _locate(ask: true);
  }

  @override
  void dispose() {
    _covered.dispose();
    _sheet.dispose();
    super.dispose();
  }

  bool get _granted => _access == LocationAccess.granted;

  void _change(VoidCallback change) => setState(() {
        change();
        _revision++;
      });

  Future<void> _locate({bool ask = false}) async {
    final access =
        ask ? await DeviceLocation.request() : await DeviceLocation.access();
    final me = access == LocationAccess.granted
        ? await DeviceLocation.current()
        : null;
    if (!mounted) return;
    _change(() {
      _access = access;
      _me = me;
    });
  }

  Future<List<SalesPoint>> _load() async {
    final app = AppScope.read(context);
    final me = _me;
    try {
      final page = await app.catalogue.salesPoints(
        q: _query,
        lat: me?.latitude,
        lng: me?.longitude,
        category: _category,
        openOnly: _openOnly,
        byDistance: _nearest && me != null,
        productId: widget.having?.id,
        size: 100,
      );
      _offline = false;
      return page.items;
    } on ApiException catch (e) {
      if (!e.isNetwork) rethrow;
      _offline = true;
      return const [];
    }
  }

  Future<void> _toggleNearby() async {
    if (!_granted) {
      if (_access == LocationAccess.deniedForever ||
          _access == LocationAccess.serviceOff) {
        await DeviceLocation.openSettings();
      } else {
        await _locate(ask: true);
      }
      if (!mounted) return;
      if (!_granted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(context.l10n.nearbyNeedsLocation)));
      }
      return;
    }
    _change(() => _nearest = !_nearest);
  }

  /// Folds the sheet to its smallest size, so the map shows.
  void _showMap() => _sheet.animateTo(_Sheet.collapsed,
      duration: const Duration(milliseconds: 300), curve: Curves.easeOut);

  /// A point picked on the map or in the list: it becomes the selection, moves to the top of the list, and the sheet folds.
  void _choose(SalesPoint p) {
    setState(() => _selectedId = p.id);
    final list = _listScroll;
    if (list != null && list.hasClients) list.jumpTo(0);
    _showMap();
  }

  /// The selected point first, then the rest in the order the server sent them.
  List<SalesPoint> _selectedFirst(List<SalesPoint> points) {
    final i = points.indexWhere((p) => p.id == _selectedId);
    if (i <= 0) return points;
    return [points[i], ...points.sublist(0, i), ...points.sublist(i + 1)];
  }

  Future<void> _open(SalesPoint p) async {
    final chosen = await Navigator.of(context).push<SalesPoint>(
        MaterialPageRoute(
            builder: (_) => SalesPointScreen(
                salesPointId: p.id,
                distanceM: p.distanceM,
                pick: widget.pick)));
    if (widget.pick && chosen != null && mounted) {
      Navigator.of(context).pop(chosen);
    }
  }

  Future<void> _openFilters() async {
    final result =
        await showAppSheet<({String? category, bool openOnly, bool nearest})>(
            context,
            builder: (_) => _FilterSheet(
                  category: _category,
                  openOnly: _openOnly,
                  nearest: _nearest,
                  canSortByDistance: _granted,
                ));
    if (result == null || !mounted) return;
    _change(() {
      _category = result.category;
      _openOnly = result.openOnly;
      _nearest = result.nearest;
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final having = widget.having;
    final title = having == null ? l.salesPoints : l.whereToFind(having.name);
    return Scaffold(
      appBar: AppBar(title: Text(title), actions: [
        IconButton(
            tooltip: l.scanToOrder,
            icon: const Icon(Icons.qr_code_scanner),
            onPressed: () => scanSalesPoint(context)),
      ]),
      body: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 8, 0),
          child: Row(children: [
            Expanded(
                child: SearchFilterBar(
              hint: l.searchSalesPoints,
              categories: const [],
              category: null,
              padding: EdgeInsets.zero,
              onSearch: (q) => _change(() => _query = q),
              onCategory: (_) {},
            )),
            IconButton(
                tooltip: l.filters,
                icon: const Icon(Icons.filter_list),
                onPressed: _openFilters),
          ]),
        ),
        SizedBox(
          height: 46,
          child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                _chip(context, l.nearby, Icons.near_me_outlined,
                    _granted && _nearest, _toggleNearby),
                _chip(context, l.openNow, Icons.circle, _openOnly,
                    () => _change(() => _openOnly = !_openOnly),
                    iconColor: context.tokens.success),
                _chip(
                    context,
                    l.cafe,
                    Icons.local_cafe_outlined,
                    _category == 'CAFE',
                    () => _change(
                        () => _category = _category == 'CAFE' ? null : 'CAFE')),
                _chip(
                    context,
                    l.restaurant,
                    Icons.restaurant_outlined,
                    _category == 'RESTAURANT',
                    () => _change(() => _category =
                        _category == 'RESTAURANT' ? null : 'RESTAURANT')),
              ]),
        ),
        Expanded(
          child: AsyncView<List<SalesPoint>>(
            key: const ValueKey('sales-points'),
            refreshKey: _revision,
            skeleton: const Center(child: CircularProgressIndicator()),
            load: _load,
            builder: (context, points, _) => _mapAndSheet(context, points),
          ),
        ),
      ]),
    );
  }

  Widget _chip(BuildContext context, String label, IconData icon, bool selected,
          VoidCallback onTap,
          {Color? iconColor}) =>
      Padding(
        padding: const EdgeInsets.only(right: 8),
        child: ChoiceChip(
          avatar: Icon(icon,
              size: icon == Icons.circle ? 10 : 16,
              color: iconColor ??
                  (selected ? context.tokens.onAccent : context.tokens.muted)),
          label: Text(label),
          selected: selected,
          showCheckmark: false,
          selectedColor: context.tokens.accent,
          onSelected: (_) => onTap(),
        ),
      );

  Widget _mapAndSheet(BuildContext context, List<SalesPoint> points) {
    final l = context.l10n;
    final locationMissing = _access != null && !_granted;
    final listed = _selectedFirst(points);
    final having = widget.having;
    final filtered = _query.isNotEmpty || _category != null || _openOnly;
    return Stack(children: [
      SalesPointMap(
        points: points,
        selectedId: _selectedId,
        center: _me ?? _douala,
        me: _me,
        coveredFraction: _covered,
        onSelect: (p) => setState(() => _selectedId = p.id),
        onPinTap: _choose,
        onOpen: _open,
      ),
      NotificationListener<DraggableScrollableNotification>(
        onNotification: (n) {
          _covered.value = n.extent;
          return false;
        },
        child: DraggableScrollableSheet(
          controller: _sheet,
          initialChildSize: _Sheet.start,
          minChildSize: _Sheet.collapsed,
          maxChildSize: _Sheet.expanded,
          snap: false,
          builder: (context, scroll) {
            _listScroll = scroll;
            return Material(
              key: const ValueKey('sales-sheet'),
              color: context.tokens.surface,
              elevation: 10,
              borderRadius:
                  const BorderRadius.vertical(top: Radius.circular(24)),
              clipBehavior: Clip.antiAlias,
              child: CustomScrollView(controller: scroll, slivers: [
                SliverToBoxAdapter(
                  child: Center(
                    child: Container(
                      margin: const EdgeInsets.only(top: 8),
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                          color: context.tokens.muted.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(2)),
                    ),
                  ),
                ),
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 6, 8, 8),
                    child: Row(children: [
                      Expanded(
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                            Text(
                                _granted && _nearest
                                    ? l.nearbySalesPoints
                                    : l.salesPoints,
                                style: const TextStyle(
                                    fontWeight: FontWeight.w800, fontSize: 16)),
                            Text(l.resultsCount(points.length),
                                style: TextStyle(
                                    color: context.tokens.muted, fontSize: 12)),
                          ])),
                      TextButton.icon(
                        onPressed: _showMap,
                        icon: const Icon(Icons.map_outlined, size: 18),
                        label: Text(l.showOnMap),
                        style: TextButton.styleFrom(
                          foregroundColor: context.tokens.brand,
                          backgroundColor:
                              context.tokens.accent.withValues(alpha: 0.35),
                          shape: const StadiumBorder(),
                        ),
                      ),
                    ]),
                  ),
                ),
                if (locationMissing)
                  SliverToBoxAdapter(child: _locationNote(context)),
                if (_offline) SliverToBoxAdapter(child: _offlineNote(context)),
                if (points.isEmpty && !_offline)
                  SliverFillRemaining(
                    hasScrollBody: false,
                    child: EmptyState(
                        icon: Icons.storefront_outlined,
                        // with a search or filter on, another sales point may still have it
                        title: having == null || filtered
                            ? l.noSalesPoints
                            : l.noSalesPointHas(having.name),
                        message: having == null || filtered
                            ? l.tryAnotherSearch
                            : null),
                  ),
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                  sliver: SliverList.separated(
                    itemCount: listed.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, i) {
                      final p = listed[i];
                      return SalesPointCard(
                        name: p.name,
                        place: p.place,
                        imageUrl: p.imageUrl,
                        openNow: p.openNow,
                        status: salesPointStatus(context, p),
                        distance: p.distanceM == null
                            ? null
                            : DeviceLocation.distanceText(p.distanceM!,
                                Localizations.localeOf(context).toString()),
                        selected: p.id == _selectedId,
                        // picking a point goes straight to its details to confirm; browsing selects it on the map
                        onTap: widget.pick ? () => _open(p) : () => _choose(p),
                        onOpen: () => _open(p),
                      );
                    },
                  ),
                ),
              ]),
            );
          },
        ),
      ),
    ]);
  }

  Widget _locationNote(BuildContext context) {
    final l = context.l10n;
    final forever = _access == LocationAccess.deniedForever ||
        _access == LocationAccess.serviceOff;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: AppCard(
        child: Row(children: [
          Icon(Icons.location_off_outlined, color: context.tokens.warning),
          const SizedBox(width: 12),
          Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                Text(l.locationNeededTitle,
                    style: const TextStyle(fontWeight: FontWeight.w800)),
                Text(l.locationNeededBody,
                    style:
                        TextStyle(color: context.tokens.muted, fontSize: 12.5)),
              ])),
          TextButton(
            onPressed: () =>
                forever ? DeviceLocation.openSettings() : _locate(ask: true),
            child: Text(forever ? l.openSettings : l.allowLocation),
          ),
        ]),
      ),
    );
  }

  Widget _offlineNote(BuildContext context) {
    final l = context.l10n;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: AppCard(
        child: Row(children: [
          Icon(Icons.wifi_off, color: context.tokens.warning),
          const SizedBox(width: 12),
          Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                Text(l.noInternetTitle,
                    style: const TextStyle(fontWeight: FontWeight.w800)),
                Text(l.noInternetBody,
                    style:
                        TextStyle(color: context.tokens.muted, fontSize: 12.5)),
              ])),
          TextButton(onPressed: () => _change(() {}), child: Text(l.tryAgain)),
        ]),
      ),
    );
  }
}

/// The filter sheet: the type of place, open now only, and the order. Its result is returned to the list.
class _FilterSheet extends StatefulWidget {
  const _FilterSheet({
    required this.category,
    required this.openOnly,
    required this.nearest,
    required this.canSortByDistance,
  });
  final String? category;
  final bool openOnly;
  final bool nearest;
  final bool canSortByDistance;

  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late String? category = widget.category;
  late bool openOnly = widget.openOnly;
  late bool nearest = widget.nearest && widget.canSortByDistance;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return AppSheet(
      title: l.filters,
      icon: Icons.tune,
      primaryLabel: l.showResults,
      onPrimary: () => Navigator.of(context).pop((
        category: category,
        openOnly: openOnly,
        nearest: nearest,
      )),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        FilterChips<String>(
          options: [
            ('CAFE', l.cafe),
            ('RESTAURANT', l.restaurant),
            ('OTHER', l.otherType),
          ],
          selected: category,
          allLabel: l.allTypes,
          wrap: true,
          padding: EdgeInsets.zero,
          onSelected: (value) => setState(() => category = value),
        ),
        const SizedBox(height: 8),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(l.openNow),
          value: openOnly,
          onChanged: (v) => setState(() => openOnly = v),
        ),
        Wrap(spacing: 8, children: [
          ChoiceChip(
            label: Text(l.sortNearest),
            selected: nearest,
            showCheckmark: false,
            selectedColor: context.tokens.accent,
            onSelected: widget.canSortByDistance
                ? (_) => setState(() => nearest = true)
                : null,
          ),
          ChoiceChip(
            label: Text(l.sortName),
            selected: !nearest,
            showCheckmark: false,
            selectedColor: context.tokens.accent,
            onSelected: (_) => setState(() => nearest = false),
          ),
        ]),
        TextButton(
          onPressed: () => setState(() {
            category = null;
            openOnly = false;
            nearest = widget.canSortByDistance;
          }),
          child: Text(l.reset),
        ),
      ]),
    );
  }
}
