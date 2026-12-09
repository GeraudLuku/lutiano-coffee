import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_scope.dart';
import '../customer/scan_customer_screen.dart';

/// Scan a customer's reward QR, show what it is, and give it on confirmation.
Future<void> scanReward(BuildContext context) async {
  final app = AppScope.read(context);
  final l = context.l10n;
  final op = app.operation;
  if (op == null) return;
  final code = await Navigator.of(context).push<String>(
      MaterialPageRoute(builder: (_) => const ScanCustomerScreen()));
  if (code == null || !context.mounted) return;
  try {
    final r = await app.rewards.lookup(code);
    if (!context.mounted) return;
    final give = await showAppSheet<bool>(context,
        builder: (ctx) => AppSheet(
              title: r.rewardName,
              icon: Icons.card_giftcard_outlined,
              body: l.rewardFor(r.customerName),
              primaryLabel: l.giveReward,
              onPrimary: r.usable ? () => Navigator.of(ctx).pop(true) : null,
              secondaryLabel: l.cancel,
              onSecondary: () => Navigator.of(ctx).pop(false),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                if (r.discountPct != null)
                  Text(l.takeOffPercent(r.discountPct!),
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontWeight: FontWeight.w800)),
                if (r.requiresStock)
                  Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child:
                          Text(l.fromThisStock, textAlign: TextAlign.center)),
                if (!r.usable)
                  Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                          r.state == 'USED'
                              ? l.rewardAlreadyUsed
                              : l.rewardExpiredCode,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                              color: context.tokens.danger,
                              fontWeight: FontWeight.w700))),
              ]),
            ));
    if (give != true || !context.mounted) return;
    await app.rewards.use(code, op.id);
    app.dataChanged();
    if (context.mounted) showMessage(context, l.rewardGiven);
  } catch (e) {
    if (context.mounted) showMessage(context, errorMessage(e), error: true);
  }
}
