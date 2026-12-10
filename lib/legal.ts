import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { Linking } from "react-native";

/**
 * Source unique des documents légaux : URLs et versions de consentement.
 *
 * La base vient de `extra.legalUrl` (`app.config.js`), **pas** de
 * `process.env.APP_ENVIRONMENT` : cette variable n'existe qu'au build, elle vaut
 * `undefined` dans le bundle à l'exécution (seul `EXPO_PUBLIC_*` est inliné). Un
 * ternaire ici enverrait donc tous les builds, prod comprise, sur l'intégration.
 *
 * Repli sur la prod si l'extra manque : mieux vaut un lien qui pointe vers le
 * vrai site qu'un lien vers l'intégration livré aux utilisateurs. L'erreur est
 * loggée au chargement pour que la config se voie en dev.
 */

const FALLBACK_BASE_URL = "https://allinapp.fr";

const configured = (Constants.expoConfig?.extra as { legalUrl?: string } | undefined)?.legalUrl;

if (!configured)
    console.error("lib/legal : extra.legalUrl absent d'app.config.js — repli sur l'URL de production");

const BASE_URL = (configured ?? FALLBACK_BASE_URL).replace(/\/$/, "");

export type LegalDocument = "cgu" | "privacy";

export const LEGAL_URLS: Record<LegalDocument, string> = {
    cgu: `${BASE_URL}/cgu`,
    privacy: `${BASE_URL}/confidentialite`,
};

/**
 * Version des CGU / politique de confidentialité acceptée par l'utilisateur.
 * À incrémenter à **chaque** modification de l'un des deux textes : c'est ce qui
 * déclenche une nouvelle demande d'acceptation au lancement suivant.
 */
export const LEGAL_VERSION = "1";

/**
 * Version de l'encart « restrictions alimentaires » (art. 9 RGPD).
 * Volontairement distincte de `LEGAL_VERSION` : retoucher le texte des repas ne
 * doit pas forcer à redemander l'acceptation des CGU.
 *
 * v2 : le catalogue couvre désormais des données de santé (sans gluten, sans
 * lactose, sans fruits à coque) en plus des convictions religieuses ou
 * philosophiques. La finalité ne change pas, mais la nature des données
 * collectées change — l'accord doit donc être redemandé sur ce texte-là.
 */
export const RESTRICTIONS_CONSENT_VERSION = "2";

/**
 * Ouvre un document dans le navigateur in-app, pour ne pas éjecter l'utilisateur
 * vers Safari au milieu d'un parcours de consentement. Repli `Linking` si le
 * navigateur intégré est indisponible.
 */
export const openLegal = async (document: LegalDocument): Promise<void> => {
    const url = LEGAL_URLS[document];

    try {
        await WebBrowser.openBrowserAsync(url);
    } catch (err) {
        console.error("Document légal : échec du navigateur in-app, repli Linking", err);
        // Le repli ne doit jamais rejeter : un onPress qui rejette laisse une
        // promesse non gérée, et l'utilisateur ne saurait pas que rien ne s'est
        // ouvert alors qu'il doit lire le texte pour consentir.
        try {
            await Linking.openURL(url);
        } catch (fallbackErr) {
            console.error("Document légal : impossible d'ouvrir le document", fallbackErr, url);
        }
    }
};
