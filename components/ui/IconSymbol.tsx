// Fallback for using MaterialIcons on Android and web.

import useColors from "@/hooks/styles/useColors";
import MaterialIcons from "@react-native-vector-icons/material-icons/static";
import { SymbolWeight } from 'expo-symbols';
import { ComponentProps } from 'react';
import { OpaqueColorValue, type StyleProp, type TextStyle } from 'react-native';

type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];
type IconSymbolName = keyof typeof MAPPING;
export type { IconSymbolName };

/**
 * Add your SF Symbols to Material Icons mappings here.
 * - see Material Icons in the [Icons Directory](https://icons.expo.fyi).
 * - see SF Symbols in the [SF Symbols](https://developer.apple.com/sf-symbols/) app.
 */
const MAPPING = {
  'house.fill': 'home',
  'paperplane.fill': 'send',
  'chevron.left.forwardslash.chevron.right': 'code',
  'arrow.clockwise': 'refresh',
  'xmark.circle': 'cancel',
  "xmark": "close",
  'pencil': 'edit',
  "person.circle": "person",
  "plus.circle": "add-circle-outline",
  "plus": "add",
  "checkmark": "check",
  "checkmark.circle": "check-circle",
  "checkmark.circle.fill": "check-circle",
  "calendar": "calendar-month",
  "eurosign.circle": "euro-symbol",
  "bed.double": "bed",
  "ellipsis": "more-horiz",
  "flame": "local-fire-department",
  "arrow.left": "arrow-back",
  "arrow.right": "arrow-forward",
  "arrow.up.right": "arrow-outward",
  "arrow.up.left": "subdirectory-arrow-right",
  "cart": "shopping-cart",
  "link": "insert-link",
  "trash": "delete-outline",
  "trash.fill": "delete",
  "suit.spade": "fastfood",
  "list.dash": "format-list-bulleted",
  "clock": "access-time",
  "exclamationmark": "warning",
  "exclamationmark.triangle": "warning",
  "magnifyingglass": "search",
  "star": "star-border",
  "star.fill": "star",
  "circle": "radio-button-off",
  "circle.fill": "radio-button-checked",
  "message": "chat-bubble-outline",
  "doc.on.doc": "content-copy",
  "square.and.arrow.up": "share",
  "list.bullet": "list",
  "person": "person",
  "person.2.fill": "people",
  "chart.bar.fill": "bar-chart",
  "chevron.down": "keyboard-arrow-down",
  "chevron.up": "keyboard-arrow-up",
  'chevron.right': 'keyboard-arrow-right',
  'chevron.left': 'keyboard-arrow-left',
  "bookmark.fill": "bookmark",
  "bookmark": "bookmark-outline",
  "smiley": "face",
  "mappin": "location-pin",
  "map": "map",
  "sportscourt": "sports-gymnastics",
  "moon.stars.fill": "nights-stay",
  "info.circle": "info-outline",
  "line.horizontal.3": "view-headline",
  "eye": "visibility",
  "eye.fill": "visibility",
  "eye.slash": "visibility-off",
  "eye.slash.fill": "visibility-off",
  "bag.fill": "shopping-bag",
  "tray": "how-to-vote",
  "exclamationmark.circle.fill": "error",
  "gear": "settings",
  "lock.open": "lock-open",
  "lock.fill": "lock",
  "lock": "lock-outline",
  "number.circle": "add-circle-outline",
  "number.circle.fill": "add-circle",
  "doc.plaintext": "text-snippet",
  "bubble.left.fill": "chat-bubble",
  "flag.fill": "flag",
  "person.2": "people-outline",
  "plus.circle.fill": "add-circle",
  "nosign": "do-not-disturb",
  "ticket": "confirmation-number",
  "bus": "directions-bus",
  "shield": "verified-user",
  "sim": "sim-card"
} satisfies Record<string, MaterialIconName>;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 * This ensures a consistent look across platforms, and optimal resource usage.
 * Icon `name`s are based on SF Symbols and require manual mapping to Material Icons.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color?: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  const { text } = useColors();
  return <MaterialIcons color={color ? color : text} size={size} name={MAPPING[name]} style={style} />;
}
