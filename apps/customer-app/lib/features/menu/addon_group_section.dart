import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import 'addon_list_row.dart';

/// The rule for choosing from a group in words, e.g. "Required · Choose 1" or "Optional · Up to 3".
String addonRuleLabel(AppLocalizations l, AddonGroup g) {
  final status = g.required ? l.addonRequiredTag : l.addonOptionalTag;
  final max = g.maxSelect;
  final String rule;
  if (max == null) {
    rule = g.required ? l.addonAtLeast(g.minSelect) : l.addonNoLimit;
  } else if (g.required && g.minSelect == max) {
    rule = l.addonChooseExactly(max);
  } else if (g.required) {
    rule = l.addonRange(g.minSelect, max);
  } else if (max == 1) {
    rule = l.addonChooseExactly(1);
  } else {
    rule = l.addonUpTo(max);
  }
  return '$status · $rule';
}

/// One add-on group on the product page: its name, the rule, and its add-ons as tiles.
/// [highlighted] marks a required group the customer still has to choose from.
class AddonGroupSection extends StatelessWidget {
  const AddonGroupSection({
    super.key,
    required this.group,
    required this.selected,
    required this.highlighted,
    required this.onToggle,
    required this.onInfo,
  });

  final AddonGroup group;
  final Set<String> selected;
  final bool highlighted;
  final ValueChanged<Addon> onToggle;
  final ValueChanged<Addon> onInfo;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l = context.l10n;
    final description = group.description;
    return AnimatedContainer(
      duration: const Duration(milliseconds: 250),
      margin: const EdgeInsets.only(top: 6),
      padding: const EdgeInsets.all(6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
            color: highlighted ? t.danger : Colors.transparent, width: 2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            Expanded(child: SectionLabel(group.name)),
            Text(addonRuleLabel(l, group),
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: group.required ? t.warning : t.muted)),
          ]),
          if (description != null && description.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(description, style: TextStyle(color: t.muted)),
            ),
          // A radio per add-on when the customer picks one, a checkbox when they pick several.
          Column(children: [
            for (final a in group.addons)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: AddonListRow(
                  addon: a,
                  selected: selected.contains(a.id),
                  multiple: !group.single,
                  onToggle: () => onToggle(a),
                  onInfo: () => onInfo(a),
                ),
              ),
          ]),
        ],
      ),
    );
  }
}
