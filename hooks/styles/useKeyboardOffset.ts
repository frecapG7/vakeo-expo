import { useCallback, useState, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";

/**
 * Décalage à passer au `keyboardVerticalOffset` d'un `KeyboardAvoidingView` placé
 * sous un header natif.
 *
 * Pourquoi il en faut un : `KeyboardAvoidingView` compare la position **absolue**
 * du clavier (`endCoordinates.screenY`) à une frame qu'il relève dans son propre
 * `onLayout`, donc **relative à son parent**. Sous un header natif ce parent
 * démarre sous la barre de navigation : l'écart entre les deux repères (zone de
 * statut + barre) est alors compté comme de l'espace déjà couvert par le clavier,
 * et le bas du formulaire reste caché dessous.
 *
 * La valeur est **mesurée** (`measureInWindow` sur le conteneur) au lieu d'être
 * codée en dur : une constante ne vaut que pour une seule hauteur de barre. Les 64
 * de l'ancien code correspondaient à une zone de statut de 20 pt + une barre de
 * 44 pt (iPhone SE) ; sur un appareil à Dynamic Island il manquait ~40 pt.
 *
 * Repère : iOS convertit la fin du clavier en coordonnées fenêtre et `measureInWindow`
 * mesure depuis la root view qui remplit la fenêtre → même repère, garanti. Android
 * donne `screenY` en coordonnées écran alors que `measureInWindow` mesure depuis la
 * root view React : les deux ne coïncident que si la root view démarre à y = 0 du
 * display, donc **en edge-to-edge** (le cas des builds Expo actuels). Si l'edge-to-edge
 * est un jour désactivé sur un build Android, l'écart vaudra la barre de statut.
 *
 * La ref mesurée est la **ref du conteneur** (une `View` qui enveloppe le
 * `KeyboardAvoidingView`) : celui-ci est une classe, son `ref` n'est pas une ref de
 * vue RN et ne peut pas être mesurée. `onLayout` remesure à chaque changement de
 * layout du conteneur (taille ou position relative) ; un déplacement de la vue dans
 * la fenêtre qui ne change pas son layout ne le déclenche pas. Un `setState`
 * identique ne re-rend pas, donc pas de boucle layout → state → layout.
 *
 * Le retour est un objet littéral neuf à chaque rendu : consommer `offset` et
 * `onLayout` par déstructuration, jamais l'objet entier en dépendance d'effet.
 *
 * Usage :
 *   const containerRef = useRef<ComponentRef<typeof View>>(null);
 *   const keyboard = useKeyboardOffset(containerRef);
 *   <View ref={containerRef} onLayout={keyboard.onLayout} className="flex-1">
 *     <KeyboardAvoidingView keyboardVerticalOffset={keyboard.offset} … >
 */
export const useKeyboardOffset = (ref: RefObject<ComponentRef<typeof View> | null>) => {
    const [offset, setOffset] = useState(0);

    const onLayout = useCallback(() => {
        const node = ref.current;
        if (!node) {
            // Ref non attachée : le décalage reste à 0 et le bas du formulaire passe
            // sous le clavier. Silencieux sinon — un offset nul n'a aucun symptôme.
            if (__DEV__)
                console.warn("useKeyboardOffset: container not measurable, keyboard offset set to 0");
            return;
        }
        node.measureInWindow((_x, y) => setOffset(y));
    }, [ref]);

    return { offset, onLayout };
};
