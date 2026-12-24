import { StartVenture } from '~/features/ventures/StartVenture';
import type { Route } from './+types/app.ventures.new';

export function meta(): Route.MetaDescriptors {
  return [{ title: 'Start a venture — Begin' }];
}

export default function StartVentureRoute() {
  return <StartVenture />;
}
