import { Button } from '@baechan/ui/atoms/button';
import { toast } from '@baechan/ui/lib/toast/toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';

import { api } from '@/api/client';
import { SessionEndedError } from '@/api/errors';
import { clearSession } from '@/api/session';

type LogoutButtonProps = {
  /** true면 지금 히스토리 칸을 로그인 화면으로 바꾼다 */
  replace?: boolean;
};

export function LogoutButton({ replace }: LogoutButtonProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { mutate: logout, isPending } = useMutation({
    mutationFn: () => api.POST('/auth/admin/logout'),
    onSuccess: async () => {
      clearSession();
      await navigate({ to: '/login', replace });
      queryClient.clear();
    },
    onError: (error) => {
      // 로그인 쿠키는 서버만 지울 수 있다. 실패했는데 화면만 내보내면 새로고침할 때 다시 로그인된다
      if (!(error instanceof SessionEndedError)) {
        toast.error('로그아웃하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      }
    },
  });

  return (
    <Button variant="outline" size="sm" disabled={isPending} onClick={() => logout()}>
      로그아웃
    </Button>
  );
}
