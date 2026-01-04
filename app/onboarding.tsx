import { colors } from '@/constants/theme';
import { scale, verticalScale } from '@/utils/styling';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const OnboardingScreen = () => {
  const handleGetStarted = () => {
    router.push('/')
  };

  // Animation values
  const glowAnim = useRef(new Animated.Value(0)).current;
  const headerAnim = useRef(new Animated.Value(0)).current;
  const logoAnim = useRef(new Animated.Value(0)).current;
  const subtitleAnim = useRef(new Animated.Value(0)).current;
  const buttonAnim = useRef(new Animated.Value(0)).current;

  // Glow pulse interpolations
  const opacityAnim = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.5, .8] });
  const scaleAnim = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1.02] });

  // Header animations
  const headerOpacity = headerAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const headerTranslateY = headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] });

  // Logo animations
  const logoOpacity = logoAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const logoScale = logoAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });

  // Subtitle animations
  const subtitleOpacity = subtitleAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const subtitleTranslateY = subtitleAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });

  // Button animations
  const buttonOpacity = buttonAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const buttonScale = buttonAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });

  useEffect(() => {
    // Glow pulse loop
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 1600, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 1600, useNativeDriver: true }),
      ])
    );
    glowLoop.start();

    // Staggered entrance animations
    Animated.stagger(150, [
      Animated.spring(headerAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.spring(logoAnim, {
        toValue: 1,
        tension: 40,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.spring(subtitleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.spring(buttonAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    return () => glowLoop.stop();
  }, []);

  return (
    <LinearGradient
      colors={[colors.neutral[100], colors.neutral[300], colors.neutral[400]]}
      style={styles.container}>
      {/* Header text */}
      <Animated.View 
        style={[
          styles.headerContainer,
          {
            opacity: headerOpacity,
            transform: [{ translateY: headerTranslateY }]
          }
        ]}>
        <Text style={styles.headerMain}>Your memories,</Text>
        <Text style={styles.headerItalic}>always with you.</Text>
      </Animated.View>

      {/* Logo with glowing hue effect */}
      <Animated.View 
        style={[
          styles.circleContainer,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }]
          }
        ]}>
        {/* Animated golden glow behind - multiple layers for soft diffusion */}
        <Animated.View 
          style={[
            styles.glowContainer,
            { 
              opacity: opacityAnim, 
              transform: [{ scale: scaleAnim }] 
            }
          ]}>
          {/* Outer glow layer */}
          <View style={styles.glowOuter} />
          {/* Mid glow layer */}
          <View style={styles.glowMid} />
          {/* Inner glow layer */}
          <View style={styles.glowInner} />
        </Animated.View>

        {/* Logo on top */}
        <Image 
          source={require('../assets/images/logo.png')} 
          style={styles.image} 
        />
      </Animated.View>

      {/* Subtitle */}
      <Animated.View
        style={{
          opacity: subtitleOpacity,
          transform: [{ translateY: subtitleTranslateY }]
        }}>
        <Text style={styles.subtitle}>
          Create, search, and explore your{'\n'}memories in a new way.
        </Text>
      </Animated.View>

      {/* Get Started Button */}
      <Animated.View
        style={{
          opacity: buttonOpacity,
          transform: [{ scale: buttonScale }]
        }}>
        <TouchableOpacity 
          style={styles.button}
          onPress={handleGetStarted}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>Get started</Text>
        </TouchableOpacity>
      </Animated.View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.neutral[100],
    paddingHorizontal: scale(32),
    justifyContent: 'center',
    alignItems: 'center',
    gap: verticalScale(20),
  },
  headerContainer: {
    alignItems: 'center',
  },
  headerMain: {
    fontFamily: 'Lora',
    fontSize: scale(30),
    color: colors.brown.darkest,
    textAlign: 'center',
  },
  headerItalic: {
    fontFamily: 'Lora',
    fontSize: scale(30),
    fontStyle: 'italic',
    color: colors.brown.darkest,
    textAlign: 'center',
  },
  circleContainer: {
    width: scale(280),
    height: scale(280),
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  glowContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowOuter: {
    position: 'absolute',
    width: scale(300),
    height: scale(300),
    borderRadius: scale(170),
    backgroundColor: 'rgba(255, 215, 0, 0.08)',
    shadowColor: '#E6C98D',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 40,
  },
  glowMid: {
    position: 'absolute',
    width: scale(275),
    height: scale(275),
    borderRadius: scale(155),
    backgroundColor: 'rgba(255, 215, 0, 0.12)',
    shadowColor: '#E6C98D',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 30,
  },
  glowInner: {
    position: 'absolute',
    width: scale(250),
    height: scale(250),
    borderRadius: scale(142.5),
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
    shadowColor: '#E6C98D',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  image: {
    width: scale(210),
    height: scale(210),
    opacity: 0.7,
    resizeMode: 'contain',
    zIndex: 1,
  },
  subtitle: {
    fontFamily: 'Work Sans',
    fontSize: scale(16),
    color: colors.brown.dark,
    textAlign: 'center',
    lineHeight: scale(24),
  },
  button: {
    backgroundColor: colors.brown.darkest,
    paddingVertical: verticalScale(18),
    borderRadius: scale(28),
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: scale(280),
  },
  buttonText: {
    fontFamily: 'Work Sans',
    fontSize: scale(17),
    fontWeight: '500',
    color: colors.neutral.white,
    letterSpacing: 0.2,
  },
});

export default OnboardingScreen;