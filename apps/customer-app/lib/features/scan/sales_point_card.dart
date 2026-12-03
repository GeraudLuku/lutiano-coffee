import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';

/// A sales point as a row: photo, name, distance and address, the open or closed status, and an arrow to its details.
/// [onTap] is the row's own tap (the list selects the point on the map with it); [onOpen] opens the details, and when it is
/// null the row's tap opens them.
class SalesPointCard extends StatelessWidget {
  const SalesPointCard({
    super.key,
    required this.name,
    required this.onTap,
    this.place = '',
    this.imageUrl,
    this.openNow,
    this.status,
    this.distance,
    this.selected = false,
    this.onOpen,
  });

  final String name;
  final String place;
  final String? imageUrl;

  /// Null when the status is not known; no chip is shown then.
  final bool? openNow;

  /// The status line to show, when the caller has worked it out (for example "Closed · Opens at 7:00 AM").
  final String? status;

  /// The distance text ("150 m"), when the position is known.
  final String? distance;
  final bool selected;
  final VoidCallback onTap;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final t = context.tokens;
    final statusText =
        status ?? (openNow == null ? '' : (openNow! ? l.openNow : l.closedNow));
    final line = [
      if (distance != null) distance!,
      if (place.isNotEmpty) place,
    ].join(' · ');
    return AppCard(
      padding: const EdgeInsets.all(10),
      color: selected ? t.accentSoft : null,
      onTap: onTap,
      semanticLabel: [name, line, statusText]
          .where((part) => part.isNotEmpty)
          .join(', '),
      child: Row(children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: SizedBox(
              width: 64,
              height: 64,
              child: ProductImage(url: imageUrl, radius: 0)),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w800)),
                if (line.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Row(children: [
                    Icon(Icons.place_outlined, size: 14, color: t.muted),
                    const SizedBox(width: 4),
                    Expanded(
                        child: Text(line,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(color: t.muted, fontSize: 12.5))),
                  ]),
                ],
                if (statusText.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  StatusChip(statusText,
                      tone: openNow == false
                          ? StatusTone.danger
                          : StatusTone.success),
                ],
              ]),
        ),
        if (onOpen != null)
          IconButton(
              tooltip: l.salesPoint,
              icon: Icon(Icons.chevron_right, color: t.brand),
              onPressed: onOpen)
        else
          Icon(Icons.chevron_right, color: t.brand),
      ]),
    );
  }
}
