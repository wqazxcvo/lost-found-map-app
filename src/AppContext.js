// 모든 화면이 같이 쓰는 값(로그인 정보, 데이터, 화면 이동, 알림창)을 꺼내 쓰는 곳이에요.
import { createContext, useContext } from 'react';

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);
