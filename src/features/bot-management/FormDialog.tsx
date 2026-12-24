import { Button } from '@baechan/ui/atoms/button';
import { Dialog, DialogClose, DialogHeader, DialogTitle } from '@baechan/ui/atoms/dialog';
import { SheetDialogContent } from '@baechan/ui/elements/dialog/SheetDialogContent';
import { FormAlert } from '@baechan/ui/elements/FormAlert';
import type { ComponentProps, ReactNode } from 'react';

import { useMediaQuery } from './use-media-query';

type FormDialogProps = {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  /** 닫히는 움직임까지 끝났을 때 */
  onClosed: () => void;
  children: ReactNode;
};

/** 폰에서는 아래에서 올라오고 넓은 화면에서는 가운데에 뜨는 입력 창. */
export function FormDialog({ title, isOpen, onClose, onClosed, children }: FormDialogProps) {
  const isPhone = useMediaQuery('(width < 48rem)');

  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <SheetDialogContent
        isMobile={isPhone}
        // 바깥을 잘못 눌러 적던 것을 잃지 않게 한다
        dismissOnOutsideClick={false}
        aria-describedby={undefined}
        onCloseAutoFocus={onClosed}
        className="max-md:max-h-[90dvh] md:max-w-md"
      >
        <DialogHeader className="px-5 pt-5 pb-1">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </SheetDialogContent>
    </Dialog>
  );
}

type DialogFormProps = Pick<ComponentProps<'form'>, 'ref' | 'onSubmit' | 'children'> & {
  isSaving: boolean;
  /** 저장하지 못한 이유 */
  failure?: string;
};

/** 칸이 많아 넘치면 칸만 스크롤하고 버튼은 늘 보인다. */
export function DialogForm({ ref, isSaving, failure, onSubmit, children }: DialogFormProps) {
  return (
    <form ref={ref} noValidate className="flex min-h-0 flex-col" onSubmit={onSubmit}>
      <div className="min-h-0 space-y-4 overflow-y-auto px-5 py-3">
        {children}
        {failure && !isSaving && <FormAlert>{failure}</FormAlert>}
      </div>
      <div className="flex justify-end gap-2 px-5 pt-2 pb-5">
        <DialogClose asChild>
          <Button type="button" variant="outline">
            취소
          </Button>
        </DialogClose>
        <Button type="submit">{isSaving ? '저장하는 중' : '저장'}</Button>
      </div>
    </form>
  );
}
