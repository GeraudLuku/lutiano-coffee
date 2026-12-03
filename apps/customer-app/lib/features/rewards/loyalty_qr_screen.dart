import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import 'qr_panel.dart';

/// The customer's loyalty QR: the seller scans it at checkout so the purchase earns points.
class LoyaltyQrScreen extends StatelessWidget {
  const LoyaltyQrScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final me = AppScope.of(context).customer!;
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.myLoyaltyQr)),
      body: ListView(padding: const EdgeInsets.all(24), children: [
        Center(
            child:
                QrPanel(data: me.loyaltyQr, size: 240, label: l.myLoyaltyQr)),
        const SizedBox(height: 16),
        Text(me.fullName,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
        Text(me.code,
            textAlign: TextAlign.center,
            style: TextStyle(color: context.tokens.muted)),
        const SizedBox(height: 16),
        InfoNote(l.loyaltyQrHint),
      ]),
    );
  }
}

/// The customer's loyalty QR, in a sheet that opens only when the customer asks for it (from checkout).
Future<void> showLoyaltyQrSheet(BuildContext context, Customer me) {
  final l = context.l10n;
  return showAppSheet<void>(context,
      builder: (ctx) => AppSheet(
            title: l.myLoyaltyQr,
            icon: Icons.qr_code_2,
            body: l.loyaltyQrHint,
            secondaryLabel: l.close,
            child: Column(children: [
              QrPanel(
                  data: me.loyaltyQr,
                  size: 220,
                  label: l.myLoyaltyQr,
                  padding: 12),
              const SizedBox(height: 10),
              Text('${me.fullName} · ${me.code}',
                  style: TextStyle(color: context.tokens.muted)),
            ]),
          ));
}
