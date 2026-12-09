import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_state.dart';

/// The drinks that offer [addonId] at the chosen sales point (or on the whole menu when none is chosen yet).
Future<List<MenuItem>> drinksWithAddon(AppState app, String addonId) async {
  final point = app.salesPoint;
  final page = point == null
      ? await app.catalogue.products(size: 200)
      : await app.catalogue.productsAt(point.id, size: 200);
  return page.items.where((p) => p.addons.any((a) => a.id == addonId)).toList();
}

/// Details of one add-on: photo, name, price, description, the drinks that offer it, and a button that adds or removes it.
/// The sheet pops with the new choice (true to add, false to remove), or with nothing when it is dismissed.
class AddonDetailsSheet extends StatelessWidget {
  const AddonDetailsSheet({
    super.key,
    required this.addon,
    required this.selected,
    required this.drinks,
  });

  final Addon addon;
  final bool selected;
  final Future<List<MenuItem>> drinks;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l = context.l10n;
    final description = addon.description;
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Center(
              child: addon.imageUrl != null
                  ? ProductImage(url: addon.imageUrl, size: 120, radius: 16)
                  : Container(
                      width: 120,
                      height: 120,
                      decoration: BoxDecoration(
                        color: t.accentSoft,
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Icon(Icons.local_cafe_outlined,
                          size: 48, color: t.muted),
                    ),
            ),
            const SizedBox(height: 16),
            Row(children: [
              Expanded(
                  child: Text(addon.name,
                      style: const TextStyle(
                          fontSize: 20, fontWeight: FontWeight.w800))),
              Text('+${xaf(addon.priceXaf)}',
                  style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: t.warning)),
            ]),
            if (description != null && description.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(description),
            ],
            SectionLabel(l.goesWith),
            FutureBuilder<List<MenuItem>>(
              future: drinks,
              builder: (context, snap) {
                if (snap.connectionState != ConnectionState.done) {
                  return const Padding(
                    padding: EdgeInsets.symmetric(vertical: 12),
                    child: Center(child: CircularProgressIndicator()),
                  );
                }
                if (snap.hasError) {
                  return InfoNote(errorMessage(snap.error!),
                      icon: Icons.info_outline, tone: StatusTone.danger);
                }
                final items = snap.data ?? const <MenuItem>[];
                if (items.isEmpty) return Text(l.noDrinksForAddOn);
                return Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final d in items) Chip(label: Text(d.name)),
                ]);
              },
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: () => Navigator.of(context).pop(!selected),
                child: Text(selected ? l.removeAddOn : l.addAddOn),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
