import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../menu/menu_widgets.dart';
import '../menu/product_screen.dart';

/// About how many points this cart earns for a signed-in customer; nothing when it earns none (or the estimate fails).
class PointsHint extends StatefulWidget {
  const PointsHint({super.key, required this.amountXaf});
  final int amountXaf;

  @override
  State<PointsHint> createState() => _PointsHintState();
}

class _PointsHintState extends State<PointsHint> {
  late Future<int> _points = _estimate();

  Future<int> _estimate() => AppScope.read(context)
      .loyalty
      .estimate(widget.amountXaf)
      .catchError((_) => 0);

  @override
  void didUpdateWidget(PointsHint old) {
    super.didUpdateWidget(old);
    if (old.amountXaf != widget.amountXaf) _points = _estimate();
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<int>(
      future: _points,
      builder: (context, s) => (s.data ?? 0) > 0
          ? InfoNote(context.l10n.aboutPointsEarned(s.data!),
              icon: Icons.star_outline)
          : const SizedBox.shrink());
}

/// The products that sell best at the sales point being ordered from and are available there now, a row to add from; nothing (not even the heading) when there are none.
class PopularHere extends StatefulWidget {
  const PopularHere({super.key, required this.salesPointId});
  final String salesPointId;

  @override
  State<PopularHere> createState() => _PopularHereState();
}

class _PopularHereState extends State<PopularHere> {
  late Future<List<MenuItem>> _items = _load();

  Future<List<MenuItem>> _load() async =>
      (await AppScope.read(context).catalogue.popularAt(widget.salesPointId))
          .items
          .where((item) => item.available)
          .toList();

  @override
  void didUpdateWidget(PopularHere old) {
    super.didUpdateWidget(old);
    if (old.salesPointId != widget.salesPointId) _items = _load();
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<List<MenuItem>>(
      future: _items,
      builder: (context, s) {
        final items = s.data ?? const <MenuItem>[];
        if (items.isEmpty) return const SizedBox.shrink();
        return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SectionLabel(context.l10n.popularHere),
              SizedBox(
                height: 190,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: items.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 12),
                  itemBuilder: (context, i) {
                    final item = items[i];
                    return SizedBox(
                        width: 150,
                        child: MenuCard(
                            item: item,
                            onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(
                                    builder: (_) =>
                                        ProductScreen(item: item)))));
                  },
                ),
              ),
            ]);
      });
}
