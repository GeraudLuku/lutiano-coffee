import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';

/// A code the seller scans, on the brand's white card with a yellow frame. Used wherever the customer shows a QR code.
class QrPanel extends StatelessWidget {
  const QrPanel({
    super.key,
    required this.data,
    required this.size,
    required this.label,
    this.padding = 16,
  });
  final String data;
  final double size;
  final String label;
  final double padding;

  @override
  Widget build(BuildContext context) => Container(
        padding: EdgeInsets.all(padding),
        decoration: BoxDecoration(
            color: context.tokens.qrBackground,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: context.tokens.accent, width: 3)),
        child: QrImageView(data: data, size: size, semanticsLabel: label),
      );
}
