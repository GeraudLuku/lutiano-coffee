import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import 'package:lutiano_core/lutiano_core.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../../widgets/widgets.dart';
import '../../core/l10n.dart';

/// Opens a cash shift with an opening float. Returns true when opened.
Future<bool> showOpenShiftSheet(BuildContext context) async {
  final opened = await showAppSheet<bool>(context,
      builder: (_) => const _OpenShiftSheet());
  return opened ?? false;
}

/// Closes the open shift: counted cash vs expected, reason required for any variance.
Future<void> showCloseShiftSheet(BuildContext context) async {
  final message = await showAppSheet<String>(context,
      builder: (_) => const _CloseShiftSheet());
  if (message != null && context.mounted) showMessage(context, message);
}

final _digitsOnly = [FilteringTextInputFormatter.digitsOnly];

class _OpenShiftSheet extends StatefulWidget {
  const _OpenShiftSheet();
  @override
  State<_OpenShiftSheet> createState() => _OpenShiftSheetState();
}

class _OpenShiftSheetState extends State<_OpenShiftSheet>
    with SubmitState<_OpenShiftSheet> {
  final _float = TextEditingController(text: '0');

  @override
  void dispose() {
    _float.dispose();
    super.dispose();
  }

  Future<void> _open() async {
    final ok = await submit(
        () => AppScope.read(context).openShift(int.tryParse(_float.text) ?? 0));
    if (ok && mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) => AppSheet(
        title: context.l10n.openCashShift,
        icon: Icons.lock_open_outlined,
        body: context.l10n.countTheCashInYour,
        error: error,
        busy: busy,
        primaryLabel: context.l10n.openShift,
        onPrimary: _open,
        secondaryLabel: context.l10n.cancel,
        onSecondary: () => Navigator.pop(context, false),
        child: TextField(
            controller: _float,
            keyboardType: TextInputType.number,
            inputFormatters: _digitsOnly,
            decoration: InputDecoration(
                labelText: context.l10n.openingFloat,
                suffixText: context.l10n.xaf)),
      );
}

class _CloseShiftSheet extends StatefulWidget {
  const _CloseShiftSheet();
  @override
  State<_CloseShiftSheet> createState() => _CloseShiftSheetState();
}

class _CloseShiftSheetState extends State<_CloseShiftSheet>
    with SubmitState<_CloseShiftSheet> {
  final _counted = TextEditingController();
  final _reason = TextEditingController();

  /// What is still open across the seller's shifts, to remind them before they leave (null while loading or if it could not be read).
  CashOverview? _overview;

  @override
  void initState() {
    super.initState();
    AppScope.read(context).cash.overview().then((o) {
      if (mounted) setState(() => _overview = o);
    }, onError: (_) {});
  }

  @override
  void dispose() {
    _counted.dispose();
    _reason.dispose();
    super.dispose();
  }

  Future<void> _close(int expected) async {
    final counted = int.tryParse(_counted.text);
    if (counted == null) {
      setState(() => error = context.l10n.enterTheCashYouCounted);
      return;
    }
    if (counted != expected && _reason.text.trim().isEmpty) {
      setState(() => error = context.l10n.explainTheDifferenceBeforeClosing);
      return;
    }
    ShiftCloseResult? result;
    final ok = await submit(() async {
      result = await AppScope.read(context).closeShift(
          counted, _reason.text.trim().isEmpty ? null : _reason.text.trim());
    });
    if (!ok || !mounted) return;
    Navigator.pop(
        context,
        result!.variance == 0
            ? context.l10n.shiftClosedMatches
            : context.l10n.shiftClosedVariance(xaf(result!.variance)));
  }

  @override
  Widget build(BuildContext context) {
    final shift = AppScope.of(context).shift;
    final expected = shift?.expectedCash ?? 0;
    final counted = int.tryParse(_counted.text);
    final variance = counted == null ? null : counted - expected;
    return AppSheet(
      title: context.l10n.closeCashShift,
      icon: Icons.lock_outline,
      error: error,
      busy: busy,
      primaryLabel: context.l10n.closeShift,
      onPrimary: busy ? null : () => _close(expected),
      secondaryLabel: context.l10n.cancel,
      onSecondary: () => Navigator.pop(context),
      child: SingleChildScrollView(
        child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              InfoRow(context.l10n.openingFloat, xaf(shift?.openingFloat ?? 0)),
              InfoRow(context.l10n.expectedCash, xaf(expected), bold: true),
              // reminders before closing: undecided outflow requests are withdrawn, and unconfirmed handovers need a follow-up
              if (_overview != null && _overview!.pendingOutflows > 0) ...[
                const SizedBox(height: 10),
                InfoNote(
                    context.l10n
                        .closeRemindOutflows(_overview!.pendingOutflows),
                    icon: Icons.outbox_outlined,
                    color: AppColors.amber,
                    background: AppColors.amberSoft),
              ],
              if (_overview != null &&
                  _overview!.outstandingRemittances > 0) ...[
                const SizedBox(height: 10),
                InfoNote(
                    context.l10n.closeRemindRemittances(
                        _overview!.outstandingRemittances,
                        xaf(_overview!.outstandingRemittancesXaf)),
                    icon: Icons.payments_outlined,
                    color: AppColors.amber,
                    background: AppColors.amberSoft),
              ],
              const SizedBox(height: 10),
              TextField(
                  controller: _counted,
                  keyboardType: TextInputType.number,
                  inputFormatters: _digitsOnly,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                      labelText: context.l10n.countedCash,
                      suffixText: context.l10n.xaf)),
              if (variance != null && variance != 0) ...[
                const SizedBox(height: 10),
                Text(
                    context.l10n.varianceValue(
                        '${variance > 0 ? '+' : ''}${xaf(variance)}'),
                    style: const TextStyle(
                        color: AppColors.red, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                TextField(
                    controller: _reason,
                    maxLength: 500,
                    decoration: InputDecoration(
                        labelText: context.l10n.reasonForTheDifference)),
              ],
            ]),
      ),
    );
  }
}
