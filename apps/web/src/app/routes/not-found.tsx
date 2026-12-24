import { data } from 'react-router';
import { ErrorScreen } from '../layouts/ErrorScreen';

export function loader() {
  return data(null, { status: 404 });
}

export function meta() {
  return [{ title: 'Not found — Begin' }];
}

export default function NotFound() {
  return <ErrorScreen status={404} />;
}
