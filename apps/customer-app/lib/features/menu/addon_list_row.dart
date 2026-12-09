import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import 'addon_photo.dart';

/// One add-on as a row in its group: a radio when the customer picks exactly one (e.g. milk), a checkbox when they
/// pick several. Then its photo, name and price, and an info button. Tapping the row toggles it.
class AddonListRow extends StatelessWidget {
  const AddonListRow({
    super.key,
    required this.addon,
    required this.selected,
    required this.multiple,
    required this.onToggle,
    required this.onInfo,
  });

  final Addon addon;
  final bool selected;
  final bool multiple;
  final VoidCallback onToggle;
  final VoidCallback onInfo;

  IconData get _mark => multiple
      ? (selected ? Icons.check_box : Icons.check_box_outline_blank)
      : (selected ? Icons.radio_button_checked : Icons.radio_button_unchecked);

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l = context.l10n;
    return Semantics(
      button: true,
      selected: selected,
      label: addon.name,
      child: Material(
        color: selected ? t.accentSoft : t.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(
              color: selected ? t.accent : t.line, width: selected ? 2 : 1),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onToggle,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 4, 8),
            child: Row(children: [
              Icon(_mark, color: selected ? t.accent : t.muted, size: 22),
              const SizedBox(width: 10),
              AddonPhoto(url: addon.imageUrl, size: 40),
              const SizedBox(width: 10),
              Expanded(
                child: Text(addon.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
              if (addon.priceXaf > 0)
                Text('+${xaf(addon.priceXaf)}',
                    style: TextStyle(
                        fontWeight: FontWeight.w800, color: t.warning)),
              IconButton(
                tooltip: l.addOnDetails,
                visualDensity: VisualDensity.compact,
                icon: Icon(Icons.info_outline, color: t.muted),
                onPressed: onInfo,
              ),
            ]),
          ),
        ),
      ),
    );
  }
}
