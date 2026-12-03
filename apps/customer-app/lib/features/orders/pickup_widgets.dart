import 'dart:async';

import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../core/l10n.dart';

/// While an order waits to be accepted: how long until it expires, counted down every second.
class AcceptCountdown extends StatefulWidget {
  const AcceptCountdown({super.key, required this.until});
  final DateTime until;

  @override
  State<AcceptCountdown> createState() => _AcceptCountdownState();
}

class _AcceptCountdownState extends State<AcceptCountdown> {
  late Duration _left;
  Timer? _timer;

  Duration get _remaining {
    final d = widget.until.difference(DateTime.now());
    return d.isNegative ? Duration.zero : d;
  }

  @override
  void initState() {
    super.initState();
    _left = _remaining;
    _timer = Timer.periodic(
        const Duration(seconds: 1), (_) => setState(() => _left = _remaining));
  }

  @override
  void didUpdateWidget(AcceptCountdown old) {
    super.didUpdateWidget(old);
    _left = _remaining;
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final time =
        '${_left.inMinutes.toString().padLeft(2, '0')}:${(_left.inSeconds % 60).toString().padLeft(2, '0')}';
    return InfoNote(context.l10n.acceptCountdown(time),
        icon: Icons.timer_outlined,
        tone: StatusTone.warning);
  }
}

/// The four digits the customer shows at the counter to collect the order, also as a QR the seller can scan.
class PickupCodeCard extends StatelessWidget {
  const PickupCodeCard({super.key, required this.code});
  final String code;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return AppCard(
      child: Column(children: [
        Text(l.pickupCodeTitle, style: TextStyle(color: context.tokens.muted)),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
              color: context.tokens.qrBackground,
              borderRadius: BorderRadius.circular(16)),
          child: QrImageView(data: code, size: 160),
        ),
        const SizedBox(height: 12),
        Text(code,
            style: const TextStyle(
                fontSize: 40, fontWeight: FontWeight.w800, letterSpacing: 10)),
        const SizedBox(height: 6),
        Text(l.pickupCodeHint,
            textAlign: TextAlign.center,
            style: TextStyle(color: context.tokens.muted)),
      ]),
    );
  }
}
