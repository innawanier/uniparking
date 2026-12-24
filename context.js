import { createContext, useContext } from 'react';

// Shared app state and actions, so every screen can use them without passing props around.
export const AppContext = createContext(null);

export const useApp = () => useContext(AppContext);
