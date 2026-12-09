import 'package:flutter/widgets.dart';
import 'package:lutiano_core/lutiano_core.dart';

import 'app.dart';
import 'state/app_settings.dart';
import 'state/app_state.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await startCrashReporting();
  UpdateController.instance.configure(
      app: 'customer',
      appName: 'LUTIANO',
      defaultStoreUrl:
          'https://play.google.com/store/apps/details?id=com.lutiano.lutiano_customer');
  // Reads the cached update policy before the first frame, but for at most a second: the gate fetches the newest one in the background.
  await UpdateController.instance
      .loadCached()
      .timeout(const Duration(seconds: 1), onTimeout: () {});
  final state = AppState(
      settings: await AppSettings.load(), tokenStore: const TokenStore());
  await state.restoreSession();
  runApp(CustomerApp(state: state));
}
