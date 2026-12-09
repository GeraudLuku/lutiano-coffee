import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';
import '../../state/app_scope.dart';
import '../customer/scan_customer_screen.dart';
import 'order_widgets.dart';

/// One customer order: what was ordered, the customer's note, its progress, and the next step for the seller.
class CustomerOrderScreen extends StatefulWidget {
  const CustomerOrderScreen({super.key, required this.orderId});
  final String orderId;

  @override
  State<CustomerOrderScreen> createState() => _CustomerOrderScreenState();
}

class _CustomerOrderScreenState extends State<CustomerOrderScreen>
    with SubmitState<CustomerOrderScreen> {
  late Future<CustomerOrder> _order =
      AppScope.read(context).orders.get(widget.orderId);

  void _reload() => setState(
      () => _order = AppScope.read(context).orders.get(widget.orderId));

  Future<void> _run(Future<CustomerOrder> Function() action) async {
    final ok = await submit(() async {
      final updated = await action();
      _order = Future.value(updated);
    });
    if (ok && mounted) {
      setState(() {});
      AppScope.read(context).ordersChanged();
      AppScope.read(context).dataChanged(); // a hand-over is also a sale
    }
  }

  // Another screen changed this order (a push arrived): reload it in place, keeping what is shown.
  int _ordersVersion = 0;

  @override
  void initState() {
    super.initState();
    _ordersVersion = AppScope.read(context).ordersVersion;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final version = AppScope.of(context).ordersVersion;
    if (version != _ordersVersion) {
      _ordersVersion = version;
      _order = AppScope.read(context).orders.get(widget.orderId);
    }
  }

  Future<void> _decline() async {
    final l = context.l10n;
    String? problem;
    final text = await showAppSheet<String>(context,
        builder: (sheetCtx) => DialogFields(
              builder: (_, f) => StatefulBuilder(
                builder: (ctx, setLocal) => AppSheet(
                  title: l.declineOrder,
                  icon: Icons.block_outlined,
                  destructive: true,
                  error: problem,
                  primaryLabel: l.declineOrder,
                  onPrimary: () {
                    final t = f[0].text.trim();
                    if (t.isEmpty) {
                      setLocal(() => problem = l.enterDeclineReason);
                      return;
                    }
                    Navigator.of(sheetCtx).pop(t);
                  },
                  secondaryLabel: l.cancel,
                  child: TextField(
                      controller: f[0],
                      autofocus: true,
                      maxLength: 200,
                      decoration:
                          InputDecoration(hintText: l.declineReasonHint)),
                ),
              ),
            ));
    if (text == null || !mounted) return;
    await _run(
        () => AppScope.read(context).orders.reject(widget.orderId, text));
  }

  Future<void> _handOver(CustomerOrder o) async {
    final l = context.l10n;
    String? problem;
    final handOver = await showAppSheet<(String, String, String)>(context,
        builder: (sheetCtx) => DialogFields(
              count: 3,
              initial: ['${o.totalXaf}', '', ''],
              builder: (_, f) => StatefulBuilder(
                builder: (ctx, setLocal) => AppSheet(
                  title: l.handOver,
                  icon: Icons.payments_outlined,
                  body: l.handOverMessage(xaf(o.totalXaf)),
                  error: problem,
                  primaryLabel: l.confirmHandOver,
                  onPrimary: () {
                    if (int.tryParse(f[0].text.trim()) == null) {
                      setLocal(() => problem = l.enterCashReceived);
                      return;
                    }
                    final typed = f[1].text.trim();
                    if (typed.isNotEmpty && !RegExp(r'^\d{4}$').hasMatch(typed)) {
                      setLocal(() => problem = l.enterPickupCode);
                      return;
                    }
                    final codeGiven = typed.isNotEmpty;
                    if (!codeGiven && f[2].text.trim().isEmpty) {
                      setLocal(() => problem = l.enterPickupCode);
                      return;
                    }
                    Navigator.of(sheetCtx).pop((
                      f[0].text.trim(),
                      f[1].text.trim(),
                      f[2].text.trim()
                    ));
                  },
                  secondaryLabel: l.cancel,
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    TextField(
                        controller: f[0],
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                            labelText: l.cashReceivedLabel,
                            suffixText: l.xaf)),
                    const SizedBox(height: 12),
                    Text(l.pickupCodeLabel,
                        textAlign: TextAlign.center,
                        style: TextStyle(color: context.tokens.muted)),
                    const SizedBox(height: 10),
                    OtpBoxes(controller: f[1], length: 4),
                    const SizedBox(height: 14),
                    OutlinedButton.icon(
                        onPressed: () async {
                          final scanned = await scanPickupQr(ctx);
                          if (scanned == null) return;
                          if (RegExp(r'^\d{4}$').hasMatch(scanned)) {
                            f[1].text = scanned;
                          } else {
                            setLocal(() => problem = l.enterPickupCode);
                          }
                        },
                        icon: const Icon(Icons.qr_code_scanner),
                        label: Text(l.scanPickupCode)),
                    const SizedBox(height: 12),
                    TextField(
                        controller: f[2],
                        decoration: InputDecoration(
                            labelText: l.overrideReasonLabel,
                            helperText: l.overrideReasonHint,
                            helperMaxLines: 2)),
                  ]),
                ),
              ),
            ));
    if (handOver == null || !mounted) return;
    final app = AppScope.read(context);
    final (cash, code, reason) = handOver;
    await _run(() => app.orders.collect(widget.orderId,
        cashReceivedXaf: int.parse(cash),
        pickupCode: code.isEmpty ? null : code,
        overrideReason: reason.isEmpty ? null : reason));
    if (mounted && error == null) showMessage(context, l.orderHandedOver);
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l.customerOrder)),
      body: FutureBuilder<CustomerOrder>(
        future: _order,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done && !snap.hasData) {
            return const SkeletonDetail();
          }
          if (snap.hasError) {
            return ListView(padding: const EdgeInsets.all(16), children: [
              ErrorBanner(errorMessage(snap.error!), onRetry: _reload)
            ]);
          }
          final o = snap.data!;
          return ListView(padding: const EdgeInsets.all(16), children: [
            Row(children: [
              Expanded(
                  child: Text(o.reference,
                      style: const TextStyle(
                          fontSize: 20, fontWeight: FontWeight.w800))),
              orderStatusChip(context, o.status),
            ]),
            const SizedBox(height: 4),
            Text('${o.customerName} · ${o.operationName}',
                style: TextStyle(color: context.tokens.muted)),
            if (o.note != null && o.note!.isNotEmpty) ...[
              const SizedBox(height: 12),
              InfoNote('${l.customerNote}: ${o.note}',
                  icon: Icons.sticky_note_2_outlined)
            ],
            if (o.reason != null &&
                o.reason!.isNotEmpty &&
                !o.status.isOpen &&
                o.status != OrderStatus.collected) ...[
              SizedBox(height: 12),
              InfoNote(o.reason!,
                  tone: StatusTone.danger)
            ],
            SectionLabel(l.orderItems),
            AppCard(
              child: Column(children: [
                for (final line in o.lines)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${line.quantity}×  ',
                              style:
                                  const TextStyle(fontWeight: FontWeight.w800)),
                          Expanded(
                              child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                Text(line.name,
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w700)),
                                if (line.addons.isNotEmpty)
                                  Text(
                                      '+ ${line.addons.map((a) => a.name).join(', ')}',
                                      style: TextStyle(
                                          color: context.tokens.muted,
                                          fontSize: 12.5)),
                              ])),
                          Text(xaf(line.totalXaf)),
                        ]),
                  ),
                const Divider(),
                InfoRow(l.total, xaf(o.totalXaf), bold: true),
              ]),
            ),
            SectionLabel(l.orderProgress),
            AppCard(
              child: Column(children: [
                for (final step in o.timeline)
                  InfoRow(orderStatusLabel(context, step.status),
                      dateTime(step.at)),
              ]),
            ),
            const SizedBox(height: 16),
            if (error != null) ErrorBanner(error!),
            if (o.status == OrderStatus.placed) ...[
              FilledButton(
                  onPressed: busy
                      ? null
                      : () => _run(
                          () => AppScope.read(context).orders.accept(o.id)),
                  child: Text(l.acceptOrder)),
              const SizedBox(height: 10),
              OutlinedButton(
                  onPressed: busy ? null : _decline,
                  child: Text(l.declineOrder)),
            ],
            if (o.status == OrderStatus.accepted) ...[
              FilledButton(
                  onPressed: busy
                      ? null
                      : () =>
                          _run(() => AppScope.read(context).orders.ready(o.id)),
                  child: Text(l.markReady)),
              const SizedBox(height: 10),
              OutlinedButton(
                  onPressed: busy ? null : () => _handOver(o),
                  child: Text(l.handOver)),
              const SizedBox(height: 10),
              OutlinedButton(
                  onPressed: busy ? null : _decline,
                  child: Text(l.declineOrder)),
            ],
            if (o.status == OrderStatus.ready)
              FilledButton(
                  onPressed: busy ? null : () => _handOver(o),
                  child: Text(l.handOver)),
          ]);
        },
      ),
    );
  }
}
