import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';

import App from './App';
import OpsApp from './src/ops/OpsApp';

// 웹에서 주소 끝이 #/ops 이면 운영 콘솔을, 아니면 사용자용 앱을 보여 줍니다.
// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
const isOps = Platform.OS === 'web' && typeof window !== 'undefined' && window.location.hash.startsWith('#/ops');
registerRootComponent(isOps ? OpsApp : App);

// 주소 끝(#/ops)이 바뀌면 화면을 새로 불러와서 맞는 화면이 열리게 합니다.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => window.location.reload());
}
