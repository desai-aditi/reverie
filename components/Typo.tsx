import { Text, TextStyle } from 'react-native';
import React  from 'react';
import { colors, typography } from '@/constants/theme';
import { TypoProps } from '@/types/components';
import { verticalScale } from '@/utils/styling';
import {
    useFonts,
  WorkSans_400Regular,
  WorkSans_500Medium,
  WorkSans_600SemiBold,
  WorkSans_700Bold,
} from '@expo-google-fonts/work-sans';

export default function Typo({
    size,
    color = colors.brown.darkest,
    fontWeight = "normal",
    family,
    children,
    style,
    textProps = {},
}: TypoProps) {

    const [fontsLoaded] = useFonts({
        WorkSans_400Regular,
        WorkSans_500Medium,
        WorkSans_600SemiBold,
        WorkSans_700Bold,
      });

    const textStyle: TextStyle = {
        fontSize: size ? verticalScale(size) : verticalScale(18),
        color,
        fontWeight,
        fontFamily: family ? family : typography.sans,
    };

  return <Text style={[textStyle, style]} {...textProps}>{children}</Text>;
}