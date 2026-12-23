import { useEffect } from 'react';

import { api } from '@/api/client';
import { endSession, extendSession } from '@/api/session';

const IDLE_LIMIT_MS = 30 * 60_000;
const CHECK_INTERVAL_MS = 10_000;

// 한 탭에서 일하는 동안 다른 탭이 로그아웃하지 않게 탭끼리 나눈다. 시각만 저장한다
const LAST_ACTIVITY_KEY = 'last-activity-at';

export function recordActivity() {
  localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
}

/** 30분 동안 누르거나 입력하지 않으면 로그아웃하고, 쓰는 동안에는 로그인을 이어 간다. */
export function useIdleLogout() {
  useEffect(() => {
    const handleActivity = () => {
      // 컴퓨터가 잠들었다 깨면 검사보다 조작이 먼저 올 수 있다. 여기서도 봐야 그 조작이 로그인을 되살리지 않는다
      if (logoutIfIdle()) {
        return;
      }

      recordActivity();
      void extendSession();
    };

    // 30분짜리 타이머 하나로는 안 된다. 다른 탭의 조작으로 끝나는 시각이 밀리고, 잠든 동안에는 타이머가 멈춘다
    const timer = setInterval(logoutIfIdle, CHECK_INTERVAL_MS);

    document.addEventListener('visibilitychange', logoutIfIdle);
    // 화면이 이벤트를 멈춰 세워도 놓치지 않게 capture로 듣는다
    window.addEventListener('pointerdown', handleActivity, { capture: true });
    window.addEventListener('keydown', handleActivity, { capture: true });

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', logoutIfIdle);
      window.removeEventListener('pointerdown', handleActivity, { capture: true });
      window.removeEventListener('keydown', handleActivity, { capture: true });
    };
  }, []);
}

/** 30분 동안 쓰지 않았으면 로그아웃하고 true를 돌려준다. */
export function logoutIfIdle() {
  const lastActivityAt = Number(localStorage.getItem(LAST_ACTIVITY_KEY));

  if (Date.now() - lastActivityAt < IDLE_LIMIT_MS) {
    return false;
  }

  // 화면부터 비운다. 연결이 끊겨 쿠키가 남아도 다시 열 때 이 검사가 또 로그아웃한다
  endSession('idle');
  api.POST('/auth/admin/logout').catch(() => {});

  return true;
}
