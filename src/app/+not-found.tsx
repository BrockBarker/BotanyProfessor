import { Redirect } from 'expo-router';

// Any unknown address (for example when the web preview is opened inside another page) goes home.
export default function NotFound() {
  return <Redirect href="/" />;
}
