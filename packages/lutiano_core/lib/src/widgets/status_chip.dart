import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';

/// A small coloured pill with a status word.
class StatusChip extends StatelessWidget {
  const StatusChip(this.label, {super.key, this.tone = StatusTone.success});

  final String label;
  final StatusTone tone;

  @override
  Widget build(BuildContext context) {
    final colors = context.tokens.tone(tone);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
          color: colors.background, borderRadius: BorderRadius.circular(20)),
      child: Text(label,
          style: TextStyle(
              color: colors.foreground,
              fontWeight: FontWeight.w700,
              fontSize: 12)),
    );
  }
}
