import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';

/// A sales point, shown the same way everywhere: photo, name, address, open status and an arrow.
/// It sizes to its content, so it works in a grid cell and in a plain list.
class SalesPointCard extends StatelessWidget {
  const SalesPointCard({
    super.key,
    required this.name,
    required this.onTap,
    this.place = '',
    this.imageUrl,
    this.openNow,
  });

  final String name;
  final String place;
  final String? imageUrl;

  /// Null when the status is not known; no chip is shown then.
  final bool? openNow;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return AppCard(
      padding: EdgeInsets.zero,
      onTap: onTap,
      child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
                height: 112,
                width: double.infinity,
                child: ProductImage(url: imageUrl, radius: 0)),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w800)),
                    if (place.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Row(children: [
                        const Icon(Icons.place_outlined,
                            size: 14, color: AppColors.muted),
                        const SizedBox(width: 4),
                        Expanded(
                            child: Text(place,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                    color: AppColors.muted, fontSize: 12))),
                      ]),
                    ],
                    const SizedBox(height: 10),
                    Row(children: [
                      if (openNow == true)
                        StatusChip(l.openNow)
                      else if (openNow == false)
                        StatusChip(l.closedNow,
                            color: AppColors.red,
                            background: AppColors.redSoft),
                      const Spacer(),
                      const Icon(Icons.chevron_right, color: AppColors.navy),
                    ]),
                  ]),
            ),
          ]),
    );
  }
}
