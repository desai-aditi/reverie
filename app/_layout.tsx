import { Drawer } from "expo-router/drawer";
import '@/polyfills';
import { Stack } from "expo-router";
export default function Layout() {
  return (
    <Stack screenOptions={{ headerShown: false }} />
  );
}
