import { MyPage } from '~/features/me/MyPage';
import type { Route } from './+types/app.me';

// The profile is already in the cache: the /app layout loader seeds it for every app page.
export function meta(): Route.MetaDescriptors {
  return [{ title: 'My page — Begin' }];
}

export default function MyPageRoute() {
  return <MyPage />;
}
