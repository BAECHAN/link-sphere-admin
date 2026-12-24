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

type DeleteSourceDialogProps = {
  name?: string;
  isOpen: boolean;
  isDeleting: boolean;
  onDelete: () => void;
  onClose: () => void;
  /** 닫히는 움직임까지 끝났을 때 */
  onClosed: (event: Event) => void;
};

export function DeleteSourceDialog({
  name,
  isOpen,
  isDeleting,
  onDelete,
  onClose,
  onClosed,
}: DeleteSourceDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent
        showCloseButton={false}
        onCloseAutoFocus={onClosed}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancelRef.current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>출처를 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription>
            <b className="font-medium wrap-anywhere text-fg-neutral">{name}</b>에서 더는 글을
            가져오지 않아요. 이미 올린 글은 남아요.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="max-sm:gap-2">
          <Button ref={cancelRef} variant="outline" onClick={onClose}>
            취소
          </Button>
          <Button variant="destructive" onClick={onDelete}>
            {isDeleting ? '삭제하는 중' : '삭제'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
