import { Settings } from '~/features/settings/Settings';
import type { Route } from './+types/app.settings';

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Settings — Begin' }];
}

export default function SettingsRoute() {
  return <Settings />;
}
