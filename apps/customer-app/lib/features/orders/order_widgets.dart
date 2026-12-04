import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../data/models.dart';

String orderStatusLabel(BuildContext context, OrderStatus s) {
  final l = context.l10n;
  return switch (s) {
    OrderStatus.placed => l.orderWaitingForSeller,
    OrderStatus.accepted => l.orderPreparing,
    OrderStatus.ready => l.orderReadyStatus,
    OrderStatus.collected => l.orderCollectedStatus,
    OrderStatus.rejected => l.orderDeclined,
    OrderStatus.cancelled => l.orderCancelledStatus,
    OrderStatus.expired => l.orderExpired,
  };
}

StatusChip orderStatusChip(BuildContext context, OrderStatus s) {
  final label = orderStatusLabel(context, s);
  return switch (s) {
    OrderStatus.placed => StatusChip(label, tone: StatusTone.info),
    OrderStatus.accepted => StatusChip(label, tone: StatusTone.warning),
    OrderStatus.ready => StatusChip(label, tone: StatusTone.highlight),
    OrderStatus.collected => StatusChip(label),
    _ => StatusChip(label, tone: StatusTone.danger),
  };
}

/// What each step means to the customer, in words.
String orderStepMessage(BuildContext context, OrderStatus s) {
  final l = context.l10n;
  return switch (s) {
    OrderStatus.placed => l.stepPlaced,
    OrderStatus.accepted => l.stepAccepted,
    OrderStatus.ready => l.stepReady,
    OrderStatus.collected => l.stepCompleted,
    OrderStatus.rejected => l.stepDeclined,
    OrderStatus.cancelled => l.stepCancelled,
    OrderStatus.expired => l.stepExpired,
  };
}

/// The four steps an open order goes through, as a compact horizontal tracker for the order cards: done steps are green with a check,
/// the current step is green with its icon and a bold label, the rest are grey.
class OrderProgress extends StatelessWidget {
  const OrderProgress({super.key, required this.status});
  final OrderStatus status;

  static const _steps = [
    OrderStatus.placed,
    OrderStatus.accepted,
    OrderStatus.ready,
    OrderStatus.collected,
  ];
  static const _icons = [
    Icons.check,
    Icons.restaurant,
    Icons.place_outlined,
    Icons.shopping_bag_outlined,
  ];

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l = context.l10n;
    final current = _steps.indexOf(status);
    final labels = [
      l.orderWaitingForSeller,
      l.orderPreparing,
      l.orderReadyStatus,
      l.orderCollectedStatus,
    ];
    return Column(children: [
      LayoutBuilder(builder: (context, box) {
        // dot i sits at the centre of the i-th equal column, so the labels below line up with it
        final width = box.maxWidth;
        double centre(int i) => width * (2 * i + 1) / (2 * _steps.length);
        const dot = 36.0;
        return SizedBox(
          height: dot,
          child: Stack(children: [
            // one line from the first dot to the last, green up to the current step
            Positioned(
                left: centre(0),
                width: centre(_steps.length - 1) - centre(0),
                top: (dot - 3) / 2,
                height: 3,
                child: ColoredBox(color: t.line)),
            if (current > 0)
              Positioned(
                  left: centre(0),
                  width: centre(current) - centre(0),
                  top: (dot - 3) / 2,
                  height: 3,
                  child: ColoredBox(color: t.success)),
            for (var i = 0; i < _steps.length; i++)
              Positioned(
                  left: centre(i) - dot / 2,
                  top: 0,
                  child: _StepDot(
                      icon: _icons[i],
                      done: i < current,
                      current: i == current,
                      tokens: t)),
          ]),
        );
      }),
      const SizedBox(height: 6),
      Row(children: [
        for (var i = 0; i < _steps.length; i++)
          Expanded(
            child: Text(labels[i],
                textAlign: TextAlign.center,
                maxLines: 2,
                style: TextStyle(
                    fontSize: 12,
                    fontWeight:
                        i == current ? FontWeight.w800 : FontWeight.w500,
                    color: i > current ? t.muted : null)),
          ),
      ]),
    ]);
  }
}

class _StepDot extends StatelessWidget {
  const _StepDot(
      {required this.icon,
      required this.done,
      required this.current,
      required this.tokens});
  final IconData icon;
  final bool done, current;
  final AppTokens tokens;

  @override
  Widget build(BuildContext context) {
    final reached = done || current;
    return Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        color: reached ? tokens.success : tokens.surfaceMuted,
        shape: BoxShape.circle,
      ),
      child: Icon(icon, size: 18, color: reached ? Colors.white : tokens.muted),
    );
  }
}

/// The order's progress as a vertical timeline.
class OrderTimeline extends StatelessWidget {
  const OrderTimeline({super.key, required this.steps});
  final List<OrderStep> steps;

  @override
  Widget build(BuildContext context) => Column(children: [
        for (var i = 0; i < steps.length; i++)
          IntrinsicHeight(
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Column(children: [
                Icon(Icons.check_circle,
                    size: 22,
                    color: _isBad(steps[i].status)
                        ? context.tokens.danger
                        : context.tokens.success),
                if (i < steps.length - 1)
                  Expanded(
                      child: Container(width: 2, color: context.tokens.line)),
              ]),
              const SizedBox(width: 12),
              Expanded(
                  child: Padding(
                padding: const EdgeInsets.only(bottom: 14),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(orderStatusLabel(context, steps[i].status),
                          style: const TextStyle(fontWeight: FontWeight.w800)),
                      Text(dateTime(steps[i].at),
                          style: TextStyle(
                              color: context.tokens.muted, fontSize: 12.5)),
                      Text(orderStepMessage(context, steps[i].status)),
                    ]),
              )),
            ]),
          ),
      ]);

  static bool _isBad(OrderStatus s) =>
      s == OrderStatus.rejected ||
      s == OrderStatus.cancelled ||
      s == OrderStatus.expired;
}
