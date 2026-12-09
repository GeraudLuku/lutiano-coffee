import 'dart:async';

import 'package:material_ui/material_ui.dart';

/// A banner over whatever is on screen, sheets included, for something that just happened. It has one action and goes away
/// by itself after a few seconds, when swiped away, or when the action is taken. A new banner replaces the one on screen.
class InAppBanner {
  InAppBanner._();

  static const _shownFor = Duration(seconds: 6);
  static OverlayEntry? _current;

  static void show(
    NavigatorState navigator, {
    required String title,
    String? body,
    required String actionLabel,
    required VoidCallback onAction,
  }) {
    final overlay = navigator.overlay;
    if (overlay == null) return;
    _current?.remove();
    late final OverlayEntry entry;
    Timer? timer;
    var closed = false;
    void close() {
      if (closed) return;
      closed = true;
      timer?.cancel();
      entry.remove();
      if (_current == entry) _current = null;
    }

    entry = OverlayEntry(
        builder: (_) => _BannerView(
              title: title,
              body: body,
              actionLabel: actionLabel,
              onAction: () {
                close();
                onAction();
              },
              onDismiss: close,
            ));
    _current = entry;
    overlay.insert(entry);
    timer = Timer(_shownFor, close);
  }
}

class _BannerView extends StatelessWidget {
  const _BannerView({
    required this.title,
    required this.body,
    required this.actionLabel,
    required this.onAction,
    required this.onDismiss,
  });

  final String title, actionLabel;
  final String? body;
  final VoidCallback onAction, onDismiss;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Dismissible(
            key: ObjectKey(this),
            direction: DismissDirection.up,
            onDismissed: (_) => onDismiss(),
            child: Semantics(
              liveRegion: true,
              child: Material(
                color: scheme.primary,
                elevation: 6,
                borderRadius: BorderRadius.circular(16),
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: onAction,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(14, 12, 6, 12),
                    child: Row(children: [
                      Expanded(
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                            Text(title,
                                style: TextStyle(
                                    color: scheme.onPrimary,
                                    fontWeight: FontWeight.w800)),
                            if (body != null)
                              Text(body!,
                                  style: TextStyle(color: scheme.onPrimary)),
                          ])),
                      TextButton(
                          onPressed: onAction,
                          child: Text(actionLabel,
                              style: TextStyle(color: scheme.secondary))),
                    ]),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
