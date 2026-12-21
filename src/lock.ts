import { createContext, useContext } from 'react';

export const LockCtx = createContext<{ lock: () => void }>({ lock: () => {} });
export const useLock = () => useContext(LockCtx);
