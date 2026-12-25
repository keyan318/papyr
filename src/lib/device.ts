import { Alert as NativeAlert, Platform, type AlertButton } from 'react-native';

/** What to call the thing in the reader's hands. On the website it may be a phone or a computer. */
export const device = Platform.OS === 'web' ? 'device' : 'phone';

/** The phone's own message box. Browsers get theirs, because on the web React Native's does nothing at all. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    if (Platform.OS !== 'web') return NativeAlert.alert(title, message, buttons);
    const text = message ? `${title}\n\n${message}` : title;
    const action = buttons?.find((b) => b.style !== 'cancel');
    if (!action?.onPress) return window.alert(text);
    if (window.confirm(text)) action.onPress();
  },
};
