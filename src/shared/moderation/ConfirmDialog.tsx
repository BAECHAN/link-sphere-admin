import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@baechan/ui/atoms/alert-dialog';
import { Button } from '@baechan/ui/atoms/button';
import { useRef } from 'react';

import { notifyFailure } from '@/shared/failures';

import { useModerationAction } from './actions';
import type { ModerationDialogProps } from './dialog-props';

type ConfirmDialogProps = Omit<ModerationDialogProps, 'onDone'> & {
  title: string;
  description: string;
  /** 하는 일의 이름과, 하는 동안 보일 말 */
  confirm: { label: string; pending: string; isDestructive?: boolean };
  mutationFn: () => Promise<unknown>;
  describeError: (error: Error) => string;
  onDone: () => void;
};

/** 적을 것 없이 한 번 더 묻고 처리하는 창. 잘못 눌러 넘어가지 않게 취소에 초점을 둔다. */
export function ConfirmDialog({
  title,
  description,
  confirm,
  mutationFn,
  describeError,
  listKey,
  isOpen,
  onClose,
  onClosed,
  onDone,
}: ConfirmDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const closeIfOpen = () => {
    // 기다리는 사이 이 창을 닫고 다른 창을 열었을 수 있다
    if (contentRef.current) {
      onClose();
    }
  };
  const { isPending, mutate } = useModerationAction({
    mutationFn,
    listKey,
    onSuccess: () => {
      onDone();
      closeIfOpen();
    },
    onError: (error) => {
      closeIfOpen();
      notifyFailure(error, describeError(error));
    },
  });

  return (
    <AlertDialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent
        ref={contentRef}
        showCloseButton={false}
        onCloseAutoFocus={onClosed}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancelRef.current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="max-sm:gap-2">
          <Button ref={cancelRef} variant="outline" onClick={onClose}>
            취소
          </Button>
          <Button
            variant={confirm.isDestructive ? 'destructive' : 'default'}
            onClick={() => !isPending && mutate()}
          >
            {isPending ? confirm.pending : confirm.label}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
