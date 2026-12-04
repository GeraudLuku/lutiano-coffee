import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import 'qr_panel.dart';

/// A wallet reward: the QR to show the seller while it is usable, or when it was used or expired.
class RewardQrScreen extends StatelessWidget {
  const RewardQrScreen(
      {super.key, required this.itemId, this.justRedeemed = false});
  final String itemId;
  final bool justRedeemed;

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(justRedeemed ? l.rewardRedeemed : l.myReward)),
      body: AsyncView<WalletItem>(
        key: ValueKey('reward-$itemId'),
        refreshKey: app.loyaltyVersion,
        load: () => app.loyalty.walletItem(itemId),
        builder: (context, w, _) =>
            ListView(padding: const EdgeInsets.all(24), children: [
          Text(w.name,
              textAlign: TextAlign.center,
              style:
                  const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          Text(l.pointsValue(w.points),
              textAlign: TextAlign.center,
              style: TextStyle(color: context.tokens.muted)),
          const SizedBox(height: 16),
          if (w.isAvailable && w.qr != null) ...[
            Center(child: QrPanel(data: w.qr!, size: 230, label: l.rewardQr)),
            const SizedBox(height: 12),
            Text(l.showThisToSeller, textAlign: TextAlign.center),
            if (w.validUntil != null)
              Text(l.validUntilDate(dayMonthYear(w.validUntil!)),
                  textAlign: TextAlign.center,
                  style: TextStyle(color: context.tokens.muted)),
          ] else
            InfoNote(
                w.state == 'USED'
                    ? l.rewardUsedOn(
                        w.usedAt == null ? '' : dayMonthYear(w.usedAt!))
                    : l.rewardExpiredMessage,
                tone:
                    w.state == 'USED' ? StatusTone.success : StatusTone.danger),
        ]),
      ),
    );
  }
}
