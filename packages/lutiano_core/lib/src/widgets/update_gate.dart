import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../update/update_config.dart';
import '../update/update_policy.dart';
import 'update_page.dart';

/// Wraps the app at its root (`MaterialApp.builder`). A forced or maintenance decision replaces the app with [UpdatePage],
/// and the Android back button cannot get past it. A soft decision shows a cancellable [UpdatePage] over the app. It fetches
/// the newest policy on start and on resume.
class UpdateGate extends StatefulWidget {
  const UpdateGate({super.key, required this.child, this.controller});

  final Widget child;

  /// Defaults to the app's singleton; tests pass their own.
  final UpdateController? controller;

  @override
  State<UpdateGate> createState() => _UpdateGateState();
}

class _UpdateGateState extends State<UpdateGate> with WidgetsBindingObserver {
  late final UpdateController _controller = widget.controller ?? UpdateController.instance;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _controller.addListener(_syncBackHandling);
    _syncBackHandling();
    _controller.refresh();
  }

  @override
  void dispose() {
    _controller.removeListener(_syncBackHandling);
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Android sends the back button to the framework only when the framework says it handles it. The app's navigator
  /// does that only while it has a route to pop, and it is removed on a blocking screen, so the gate asks for it.
  void _syncBackHandling() {
    if (_controller.decision != UpdateDecision.none) SystemNavigator.setFrameworkHandlesBack(true);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _controller.refresh();
  }

  /// Back does nothing on a blocking screen, and dismisses the soft prompt.
  @override
  Future<bool> didPopRoute() async {
    switch (_controller.decision) {
      case UpdateDecision.forced:
      case UpdateDecision.maintenance:
        return true;
      case UpdateDecision.soft:
        await _controller.dismissSoft();
        return true;
      case UpdateDecision.none:
        return false;
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final decision = _controller.decision;
        final blocking = decision == UpdateDecision.forced || decision == UpdateDecision.maintenance;
        // The child keeps its place in the tree while the soft prompt is shown, so the screen the user is on is not reset.
        return Stack(
          fit: StackFit.expand,
          children: [
            if (!blocking) widget.child,
            if (blocking || decision == UpdateDecision.soft)
              UpdatePage(
                mode: decision,
                appName: _controller.appName,
                storeUrl: _controller.storeUrl,
                onLater: decision == UpdateDecision.soft ? () => _controller.dismissSoft() : null,
                onCheckAgain: decision == UpdateDecision.maintenance ? () => _controller.refresh() : null,
              ),
          ],
        );
      },
    );
  }
}
