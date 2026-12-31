import { Redirect } from 'expo-router';

export default function LawyerEntry() {
  return <Redirect href="/(auth)/sign-in?apply=lawyer" />;
}
