import { Landing } from '~/features/landing/Landing';
import { useRootData } from '../root';
import type { Route } from './+types/landing';

export function meta(): Route.MetaDescriptors {
  return [
    { title: 'Begin — find the people closest to your next breakthrough' },
    {
      name: 'description',
      content:
        'Find teammates on your own campus first, then nearby campuses, then your city. Post what you need, say what you can give, and start.',
    },
  ];
}

export default function LandingRoute() {
  const root = useRootData();
  return <Landing signedIn={Boolean(root?.user)} />;
}
