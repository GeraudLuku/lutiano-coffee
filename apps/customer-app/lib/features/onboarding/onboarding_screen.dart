import 'package:flutter/services.dart';
import 'package:lutiano_core/lutiano_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/l10n.dart';
import '../../state/app_scope.dart';

/// Three slides shown once on a new phone (discover, order, rewards), then the app opens on Home. Skip is always there.
/// With [replay] (from About) the slides are shown again and closing them goes back.
class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key, this.replay = false});
  final bool replay;

  /// The warm cream the illustrations are drawn on, so the slides blend with them in light and dark mode.
  static const background = Color(0xFFFCEEE0);

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _pages = PageController();
  int _page = 0;

  static const _images = [
    'assets/onboarding/discover.webp',
    'assets/onboarding/shop.webp',
    'assets/onboarding/rewards.webp',
  ];

  @override
  void initState() {
    super.initState();
    if (!widget.replay) Analytics.log('onboarding_started');
  }

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  bool get _last => _page == _images.length - 1;

  void _finish({required bool skipped}) {
    if (widget.replay) {
      Navigator.of(context).pop();
      return;
    }
    Analytics.log(skipped ? 'onboarding_skipped' : 'onboarding_completed',
        {'page': _page + 1});
    AppScope.read(context).settings.markWelcomeSeen();
  }

  void _go(int page) => _pages.animateToPage(page,
      duration: const Duration(milliseconds: 300), curve: Curves.easeOut);

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final slides = [
      (l.onboarding1Title, l.onboarding1Body),
      (l.onboarding2Title, l.onboarding2Body),
      (l.onboarding3Title, l.onboarding3Body),
    ];
    // the slides are light in both themes: the illustrations are drawn on cream, so the status bar stays dark
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Theme(
        data: AppTheme.light(),
        child: Builder(
          builder: (context) => Scaffold(
            backgroundColor: OnboardingScreen.background,
            body: SafeArea(
              child: Column(children: [
                SizedBox(
                  height: 48,
                  child: Row(children: [
                    if (_page > 0)
                      TextButton.icon(
                          onPressed: () => _go(_page - 1),
                          icon: const Icon(Icons.arrow_back),
                          label: Text(l.onboardingBack)),
                    const Spacer(),
                    if (!_last)
                      TextButton(
                          onPressed: () => _finish(skipped: true),
                          child: Text(l.onboardingSkip)),
                  ]),
                ),
                Expanded(
                  child: PageView.builder(
                    controller: _pages,
                    itemCount: _images.length,
                    onPageChanged: (p) => setState(() => _page = p),
                    itemBuilder: (context, i) => _Slide(
                        image: _images[i],
                        title: slides[i].$1,
                        body: slides[i].$2),
                  ),
                ),
                Semantics(
                  label: l.onboardingPage(_page + 1, _images.length),
                  child: ExcludeSemantics(
                    child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          for (var i = 0; i < _images.length; i++)
                            AnimatedContainer(
                              duration: const Duration(milliseconds: 200),
                              margin: const EdgeInsets.symmetric(horizontal: 4),
                              width: i == _page ? 22 : 8,
                              height: 8,
                              decoration: BoxDecoration(
                                  color: i == _page
                                      ? context.tokens.ink
                                      : context.tokens.ink
                                          .withValues(alpha: 0.2),
                                  borderRadius: BorderRadius.circular(4)),
                            ),
                        ]),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 20, 24, 16),
                  child: SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                        onPressed: _last
                            ? () => _finish(skipped: false)
                            : () => _go(_page + 1),
                        child:
                            Text(_last ? l.startShopping : l.onboardingNext)),
                  ),
                ),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

class _Slide extends StatelessWidget {
  const _Slide({required this.image, required this.title, required this.body});
  final String image, title, body;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, box) {
          final side = (box.maxHeight * 0.62).clamp(0.0, box.maxWidth - 48);
          return SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Column(children: [
              const SizedBox(height: 8),
              ClipRRect(
                borderRadius: BorderRadius.circular(28),
                child: Image.asset(image,
                    width: side, height: side, fit: BoxFit.cover),
              ),
              const SizedBox(height: 24),
              Text(title,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      color: context.tokens.ink,
                      fontSize: 26,
                      height: 1.15,
                      fontWeight: FontWeight.w800)),
              const SizedBox(height: 10),
              Text(body,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      color: context.tokens.muted,
                      fontSize: 15.5,
                      height: 1.4)),
            ]),
          );
        },
      );
}
