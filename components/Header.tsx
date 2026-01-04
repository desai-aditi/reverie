import React  from 'react';
import { colors, spacingX, spacingY } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from 'expo-router';
import { DrawerActions } from '@react-navigation/native';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import Typo from './Typo';

export default function Header() {
    const navigation = useNavigation();
  return (
    <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.dispatch(DrawerActions.toggleDrawer())}>
            <Ionicons name="menu" size={24} color={colors.brown.darkest} />
          </TouchableOpacity>
          <Typo fontWeight={500} size={18}>Good morning, Aditi</Typo>
          <View style={styles.headerSpacer} />
        </View>
    </View>
  );
}
const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacingX._20,
    paddingBottom: spacingY._20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: {
    width: 24,
  },
})