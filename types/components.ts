import { StatusBarStyle, TextProps, TextStyle, ViewStyle } from "react-native";

export type ScreenWrapperProps = {
  className?: string;
  style?: ViewStyle;
  children: React.ReactNode;
  barStyle?: StatusBarStyle;
};

export type TypoProps = {
  size?: number;
  color?: string;
  family?: string;
  fontWeight?: TextStyle["fontWeight"];
  children: any | null;
  style?: TextStyle;
  textProps?: TextProps;
};