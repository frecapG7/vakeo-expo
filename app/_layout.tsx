import { Wordmark } from "@/components/brand/Wordmark";
import MaterialIcons from "@react-native-vector-icons/material-icons/static";
import useColors from "@/hooks/styles/useColors";
import '@/lib/calendar-config';
import '@/lib/reanimated-logger';
import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from "expo-router";
import * as Sentry from '@sentry/react-native';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { useEffect, useState } from "react";
import { useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { MenuProvider } from "react-native-popup-menu";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ToastManager from "toastify-react-native";
import '../global.css';

Sentry.init({
  dsn: 'https://837ddb9d49c31b44a1245d82bbe43a23@o4510143029837824.ingest.de.sentry.io/4510143037046864',

  // Crashs et erreurs uniquement. La session replay est retirée : elle
  // enregistrait l'écran — noms, conversations, restrictions alimentaires
  // (données de santé, art. 9) — et les taux 10 % de sessions / 100 % sur
  // erreur en faisaient une collecte de masse, pas un débogage ponctuel.
  // L'intégration feedback part aussi : aucun `showFeedbackWidget` dans l'app,
  // elle ne servait rien. Le module natif replay reste lié par la dépendance,
  // il est simplement inactif : pas de rebuild requis pour ce changement.

  // Adds more context data to events (IP address, cookies, user, etc.)
  // For more information, see docs: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
  // Minimisation : l'IP et l'identité de l'utilisateur n'aident pas à lire une
  // stack trace, elles n'ont pas à sortir de l'app.
  sendDefaultPii: false,

  // base this on env
  enabled: !__DEV__,
});


const queryClient = new QueryClient({});

export default Sentry.wrap(function RootLayout() {

  const colors = useColors();
  const colorScheme = useColorScheme();
  const baseTheme = colorScheme === "dark" ? DarkTheme : DefaultTheme;

  const [fontsLoaded, fontError] = useFonts({
    "Outfit-ExtraBold": require("../assets/fonts/Outfit-ExtraBold.ttf"),
  });

  // Splash masquée quand les polices sont prêtes ET le plancher de durée
  // écoulé : sans plancher, un démarrage très rapide (dev, warm start) fait
  // flasher le splash. Un vrai cold start qui dépasse déjà ce délai n'est
  // jamais retardé.
  const [splashMinDurationDone, setSplashMinDurationDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSplashMinDurationDone(true), 700);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if ((fontsLoaded || fontError) && splashMinDurationDone)
      SplashScreen.hide();
  }, [fontsLoaded, fontError, splashMinDurationDone]);


  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={{
          ...baseTheme,
          colors
        }}>
          <SafeAreaProvider>
            <MenuProvider>
              {/* Pas de porte CGU/PC au démarrage : l'acceptation est portée par
                  les flows qui créent un siège (cf. components/consent/ConsentNotice). */}
              <RootNav />

              {/* Icônes custom : toastify-react-native rend ses icônes par défaut via
                  l'ancien react-native-vector-icons (fonts non embarquées en Expo ->
                  glyphes rendus par la police de repli, caractères CJK sur Android).
                  On passe des ReactNodes via les packages scopés, comme IconSymbol. */}
              <ToastManager
                icons={{
                  success: <MaterialIcons name="check-circle" size={22} color="#22C55E" />,
                  error: <MaterialIcons name="error-outline" size={22} color="#EF4444" />,
                  info: <MaterialIcons name="info-outline" size={22} color="#3B82F6" />,
                  warn: <MaterialIcons name="warning" size={22} color="#F59E0B" />,
                  default: <MaterialIcons name="info-outline" size={22} color="#3B82F6" />,
                }}
                closeIcon={<MaterialIcons name="close" size={20} color="#9CA3AF" />}
              />
            </MenuProvider>
          </SafeAreaProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
});


const RootNav = () => {


  return (
    <Stack>
      <Stack.Screen name="index" options={{
        headerShown: true,
        headerTitle: () => <Wordmark size={22} />,
        headerTitleAlign: "center",
      }} />
      <Stack.Screen name="new"
        options={{
          headerShown: false,
          title: "Nouveau voyage",
          headerBackTitle: "Annuler"
        }} />
      <Stack.Screen name="join" options={{
        title: "Rejoins un voyage",
        headerBackTitle: "Annuler"
      }} />
      <Stack.Screen name="[id]" options={{
        title: "Mon voyage",
        headerShown: false
      }} />
      <Stack.Screen name="token" options={{ headerShown: false }} />

    </Stack>

  );
}
