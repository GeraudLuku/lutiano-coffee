import 'package:material_ui/material_ui.dart';

import '../core/theme.dart';

/// White rounded card with consistent padding.
class AppCard extends StatelessWidget {
  const AppCard(
      {super.key,
      required this.child,
      this.padding = const EdgeInsets.all(16),
      this.onTap,
      this.color,
      this.semanticLabel});
  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;
  final Color? color;

  /// What a screen reader says for a card that can be tapped (its text is read as one button).
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    // a tappable card with a label of its own: the text inside is not read again on top of it
    final content = onTap != null && semanticLabel != null
        ? ExcludeSemantics(child: child)
        : child;
    final card = Card(
      color: color,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
          onTap: onTap, child: Padding(padding: padding, child: content)),
    );
    if (onTap == null) return card;
    return MergeSemantics(
        child: Semantics(
            button: true, label: semanticLabel, onTap: onTap, child: card));
  }
}

/// Small uppercase heading used between sections ("QUICK ACTIONS").
class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 20, bottom: 10),
        child: Row(children: [
          Expanded(
              child: Text(text.toUpperCase(),
                  style: TextStyle(
                      color: context.tokens.muted,
                      fontWeight: FontWeight.w800,
                      fontSize: 11.5,
                      letterSpacing: 1))),
          if (trailing != null) trailing!,
        ]),
      );
}

/// Icon + label + value tile (design: "Today's Performance").
class MetricTile extends StatelessWidget {
  const MetricTile(
      {super.key,
      required this.icon,
      required this.label,
      required this.value,
      this.tone = StatusTone.success});
  final IconData icon;
  final String label, value;
  final StatusTone tone;

  @override
  Widget build(BuildContext context) {
    final colors = context.tokens.tone(tone);
    return Row(children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
              color: colors.background, borderRadius: BorderRadius.circular(10)),
          child: Icon(icon, color: colors.foreground, size: 20),
        ),
        const SizedBox(width: 10),
        Expanded(
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text(value,
                    style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 18,
                        color: context.tokens.ink))),
            Text(label,
                style: TextStyle(color: context.tokens.muted, fontSize: 12)),
          ]),
        ),
      ]);
  }
}

/// Label on the left, value on the right; used in detail cards and receipts.
class InfoRow extends StatelessWidget {
  const InfoRow(this.label, this.value,
      {super.key, this.bold = false, this.valueWidget});
  final String label;
  final String value;
  final bool bold;
  final Widget? valueWidget;

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(
        fontWeight: bold ? FontWeight.w800 : FontWeight.w600,
        color: context.tokens.ink,
        fontSize: bold ? 16 : 14);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
            child: Text(label,
                style: TextStyle(
                    color: bold ? context.tokens.ink : context.tokens.muted,
                    fontWeight: bold ? FontWeight.w800 : FontWeight.w400))),
        const SizedBox(width: 12),
        Flexible(
            child: valueWidget ??
                Text(value, style: style, textAlign: TextAlign.right)),
      ]),
    );
  }
}

/// Navigation row with icon, title, subtitle and chevron (design: profile and operation menus).
class MenuTile extends StatelessWidget {
  const MenuTile(
      {super.key,
      required this.icon,
      required this.title,
      this.subtitle,
      this.onTap,
      this.trailing,
      this.danger = false});
  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback? onTap;
  final Widget? trailing;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final color = danger ? context.tokens.danger : context.tokens.brand;
    return ListTile(
      onTap: onTap,
      contentPadding: const EdgeInsets.symmetric(horizontal: 4),
      leading: Container(
        padding: EdgeInsets.all(8),
        decoration: BoxDecoration(
            color: danger ? context.tokens.dangerSoft : context.tokens.background,
            borderRadius: BorderRadius.circular(10)),
        child: Icon(icon, color: color, size: 20),
      ),
      title: Text(title,
          style: TextStyle(
              fontWeight: FontWeight.w700,
              color: danger ? context.tokens.danger : context.tokens.ink)),
      subtitle: subtitle == null
          ? null
          : Text(subtitle!,
              style: TextStyle(color: context.tokens.muted, fontSize: 12.5)),
      trailing: trailing ??
          (onTap == null
              ? null
              : Icon(Icons.chevron_right, color: context.tokens.muted)),
    );
  }
}

/// Gold-tinted summary banner (design: total amount on payment screens).
class HighlightBox extends StatelessWidget {
  const HighlightBox({super.key, required this.label, required this.value});
  final String label, value;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: EdgeInsets.symmetric(vertical: 18, horizontal: 16),
        decoration: BoxDecoration(
            color: context.tokens.accentSoft, borderRadius: BorderRadius.circular(12)),
        child: Column(children: [
          Text(label,
              style: TextStyle(
                  color: context.tokens.ink, fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Text(value,
              style: TextStyle(
                  color: context.tokens.ink,
                  fontSize: 28,
                  fontWeight: FontWeight.w800)),
        ]),
      );
}
