import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';

/// The customer's photo, or their initial on the accent colour when there is none.
class CustomerAvatar extends StatelessWidget {
  const CustomerAvatar({super.key, required this.customer, this.size = 44});
  final Customer? customer;
  final double size;

  @override
  Widget build(BuildContext context) {
    final me = customer;
    if (me?.imageUrl != null) {
      return ProductImage(url: me!.imageUrl, size: size, radius: size / 2);
    }
    final onAccent = context.tokens.onAccent;
    return CircleAvatar(
        radius: size / 2,
        backgroundColor: context.tokens.accent,
        child: me == null || me.firstName.isEmpty
            ? Icon(Icons.person_outline, color: onAccent, size: size * 0.55)
            : Text(me.firstName[0].toUpperCase(),
                style: TextStyle(
                    color: onAccent,
                    fontWeight: FontWeight.w800,
                    fontSize: size * 0.4)));
  }
}

/// What a complete profile has, each with whether this customer has it. The phone is always there: every way in verifies it by SMS.
List<({String label, bool done})> profileSteps(
        BuildContext context, Customer me) =>
    [
      (label: context.l10n.stepPhone, done: true),
      (label: context.l10n.stepName, done: me.fullName.trim().isNotEmpty),
      (label: context.l10n.stepEmail, done: (me.email ?? '').isNotEmpty),
      (label: context.l10n.stepPhoto, done: me.imageUrl != null),
      (
        label: context.l10n.stepBirthDate,
        done: (me.birthDate ?? '').isNotEmpty
      ),
    ];

/// Rounded share of the steps done, 0 to 100.
int profilePercent(List<({String label, bool done})> steps) =>
    (100 * steps.where((s) => s.done).length / steps.length).round();

/// How complete the profile is, with the missing details as a checklist. Hidden once everything is filled in.
class ProfileCompletionCard extends StatelessWidget {
  const ProfileCompletionCard(
      {super.key, required this.customer, required this.onTap});
  final Customer customer;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final steps = profileSteps(context, customer);
    final percent = profilePercent(steps);
    if (percent >= 100) return const SizedBox.shrink();
    return AppCard(
      onTap: onTap,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(l.profileComplete(percent),
            style: const TextStyle(fontWeight: FontWeight.w800)),
        const SizedBox(height: 8),
        ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: LinearProgressIndicator(
              value: percent / 100,
              minHeight: 8,
              color: context.tokens.accent,
              backgroundColor: context.tokens.surfaceMuted),
        ),
        const SizedBox(height: 8),
        Text(l.profileCompleteHint,
            style: TextStyle(color: context.tokens.muted, fontSize: 12.5)),
        const SizedBox(height: 8),
        Wrap(spacing: 14, runSpacing: 6, children: [
          for (final s in steps)
            Row(mainAxisSize: MainAxisSize.min, children: [
              Icon(s.done ? Icons.check_circle : Icons.radio_button_unchecked,
                  size: 18,
                  color:
                      s.done ? context.tokens.success : context.tokens.muted),
              const SizedBox(width: 4),
              Text(s.label, style: const TextStyle(fontSize: 13)),
            ]),
        ]),
      ]),
    );
  }
}
