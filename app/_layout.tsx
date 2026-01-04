import { Drawer } from "expo-router/drawer";
import '@/polyfills';
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { DrawerContentScrollView, DrawerItemList } from "@react-navigation/drawer";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacingY } from "@/constants/theme";
import { scale } from "@/utils/styling";
import Typo from "@/components/Typo";

function CustomDrawerContent(props: any) {
  const insets = useSafeAreaInsets();
  
  return (
    <View style={styles.drawerContainer}>
      {/* Close button */}
      <TouchableOpacity 
        style={[styles.closeButton, { top: insets.top + 16 }]}
        onPress={() => props.navigation.closeDrawer()}
      >
        <Ionicons name="close" size={32} color={colors.brown.darkest} />
      </TouchableOpacity>

      <DrawerContentScrollView 
        {...props}
        contentContainerStyle={styles.scrollContent}
      >
        {/* User info section */}
        <View style={styles.userSection}>
          <Typo size={14} color={colors.brown.darkest}>Aditi</Typo>
          <Typo size={12} color={colors.brown.dark} style={{fontStyle: 'italic'}}>joined 2 weeks ago</Typo>
        </View>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Navigation items */}
        <DrawerItemList {...props} />

        {/* Divider before placeholder items */}
        <View style={styles.divider} />

        {/* Placeholder items */}
        <TouchableOpacity style={styles.placeholderItem}>
          <Text style={styles.itemText}>Settings</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.placeholderItem}>
          <Text style={styles.itemText}>Help & Support</Text>
        </TouchableOpacity>

      </DrawerContentScrollView>

      {/* App version at bottom */}
      <View style={[styles.versionContainer, { paddingBottom: insets.bottom + 16 }]}>
        <Text style={styles.versionText}>App version 1.0</Text>
      </View>
    </View>
  );
}

export default function Layout() {
  return (
    <Drawer
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerHideStatusBarOnOpen: true,
        drawerStyle: {
          backgroundColor: colors.neutral[400],
          width: scale(250),
        },
        // Use theme tints for drawer items
        drawerActiveTintColor: colors.brown.darkest,
        drawerInactiveTintColor: colors.brown.medium,
        drawerActiveBackgroundColor: colors.brown.light,
        drawerInactiveBackgroundColor: 'transparent',
        drawerLabelStyle: {
          fontSize: scale(14),
          fontWeight: "400",
        },
        drawerItemStyle: {
          padding: 0,
          
        },
      }}
    >
      <Drawer.Screen
        name="index"
        options={{
          drawerLabel: "Chat",
          title: "Chat",
        }}
      />
      <Drawer.Screen
        name="view"
        options={{
          drawerLabel: "Memory List",
          title: "Memory List",
        }}
      />
      <Drawer.Screen
        name="graph"
        options={{
          drawerLabel: "Memory Graph",
          title: "Memory Graph",
        }}
      />
    </Drawer>
  );
}

const styles = StyleSheet.create({
  drawerContainer: {
    flex: 1,
    backgroundColor: colors.neutral[400],
    paddingHorizontal: scale(10)
  },
  closeButton: {
    left: scale(5),
    zIndex: 10,
  },
  scrollContent: {
    gap: spacingY._16
  },
  divider: {
    height: 1,
    backgroundColor: colors.brown.medium,
    opacity: 0.3,
  },
  itemText: {
    fontSize: 18,
    color: colors.brown.medium,
  },
  versionContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#D4C5A9",
  },
  versionText: {
    fontSize: 14,
    color: colors.brown.medium,
  },
  userSection: {
    paddingTop: spacingY._8,
    gap: spacingY._8,
  }
});