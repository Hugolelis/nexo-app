import { Platform, StyleSheet, Text, View, TextStyle, ViewStyle } from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { FONT } from '../constants';

type LogoProps = {
  size?: number;
  subtitle?: boolean;
  containerStyle?: ViewStyle;
  textStyle?: TextStyle;
};

const GRADIENT_COLORS = ['#20E3FF', '#7DEBFF', '#FFD0E5', '#FF2D7A'];

export default function logo({
  size = 42,
  subtitle = true,
  containerStyle,
  textStyle,
}: LogoProps) {
  return (
    <View style={[styles.container, containerStyle]}>
      {Platform.OS === 'web' ? (
        // @react-native-masked-view/masked-view has no real web implementation —
        // it just renders the (opaque, black) mask element as-is, so the
        // gradient never shows through. CSS background-clip does the same
        // "gradient text" effect natively on web instead.
        <Text
          style={[
            styles.logoText,
            styles.webGradientText,
            { fontSize: size },
            textStyle,
          ]}
        >
          NEXO
        </Text>
      ) : (
        <MaskedView
          maskElement={
            <View style={styles.maskContainer}>
              <Text style={[styles.logoText, { fontSize: size }, textStyle]}>NEXO</Text>
            </View>
          }
        >
          <LinearGradient
            colors={GRADIENT_COLORS}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 0.8, y: 0.5 }}
            style={[styles.gradient, { height: size * 1.25 }]}
          />
        </MaskedView>
      )}

      <Text style={styles.subtitle}>rate games • own your taste</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  maskContainer: {
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gradient: {
    width: 220,
  },
  logoText: {
    fontFamily: FONT.family.display,
    fontWeight: '900',
    letterSpacing: 2,
  },
  webGradientText: {
    color: '#FF2D7A',
    // @ts-expect-error web-only CSS, unsupported by the RN style types
    backgroundImage: `linear-gradient(90deg, ${GRADIENT_COLORS.join(', ')})`,
    backgroundClip: 'text',
    // @ts-expect-error vendor-prefixed web-only CSS
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  subtitle: {
    marginTop: 6,
    fontFamily: FONT.family.body,
    fontSize: 12,
    color: '#7F8696',
    letterSpacing: 0.4,
  },
});