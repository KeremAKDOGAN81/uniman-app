export const Platform = { OS: 'android' };
export const Alert = { alert: () => {} };
export const Linking = { openSettings: async () => {} };

const listeners = new Set();
export const AppState = {
  addEventListener: (_type, listener) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  },
};
/** Uygulamanın öne gelmesi ('active') ya da arkaya geçmesi ('background'). */
export const setAppState = (state) => listeners.forEach((listener) => listener(state));
