import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../core/l10n.dart';

/// A web page shown inside the app (terms, privacy policy, licences), with a progress bar while it loads.
class WebPageScreen extends StatefulWidget {
  const WebPageScreen({super.key, required this.title, required this.url});
  final String title;
  final String url;

  @override
  State<WebPageScreen> createState() => _WebPageScreenState();
}

class _WebPageScreenState extends State<WebPageScreen> {
  late final WebViewController _controller;
  int _progress = 0;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setNavigationDelegate(NavigationDelegate(
        onProgress: (p) => setState(() => _progress = p),
        onPageFinished: (_) => setState(() => _progress = 100),
        onWebResourceError: (e) {
          // only the page itself counts; a failed image or script does not
          if (e.isForMainFrame ?? false) setState(() => _failed = true);
        },
      ));
    final uri = Uri.tryParse(widget.url);
    if (uri == null || uri.scheme != 'https') {
      _failed = true;
    } else {
      _controller.loadRequest(uri);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: Column(children: [
        if (_progress < 100 && !_failed)
          LinearProgressIndicator(value: _progress / 100, minHeight: 2),
        Expanded(
          child: _failed
              ? Center(
                  child: Padding(
                      padding: const EdgeInsets.all(24),
                      child:
                          Text(l.pageUnavailable, textAlign: TextAlign.center)))
              : WebViewWidget(controller: _controller),
        ),
      ]),
    );
  }
}
