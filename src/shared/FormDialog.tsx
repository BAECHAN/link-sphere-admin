import { Button } from '@baechan/ui/atoms/button';
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@baechan/ui/atoms/dialog';
import { SheetDialogContent } from '@baechan/ui/elements/dialog/SheetDialogContent';
import { FormAlert } from '@baechan/ui/elements/FormAlert';
import type { ComponentProps, ReactNode } from 'react';

import { useMediaQuery } from './use-media-query';

type FormDialogProps = {
  title: string;
  description?: string;
  isOpen: boolean;
  onClose: () => void;
  /** 닫히는 움직임까지 끝났을 때 */
  onClosed: (event: Event) => void;
  children: ReactNode;
};

/** 폰에서는 아래에서 올라오고 넓은 화면에서는 가운데에 뜨는 입력 창. */
export function FormDialog({
  title,
  description,
  isOpen,
  onClose,
  onClosed,
  children,
}: FormDialogProps) {
  const isPhone = useMediaQuery('(width < 48rem)');

  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <SheetDialogContent
        isMobile={isPhone}
        // 바깥을 잘못 눌러 적던 것을 잃지 않게 한다
        dismissOnOutsideClick={false}
        // 설명이 없으면 이을 글이 없다고 알려야 한다. 있으면 부품이 스스로 잇는다
        {...(!description && { 'aria-describedby': undefined })}
        onCloseAutoFocus={onClosed}
        className="max-md:max-h-[90dvh] md:max-w-md"
      >
        <DialogHeader className="px-5 pt-5 pb-1">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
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
  /** 저장이 아닌 일을 하는 창이면 버튼에 적을 말. 하는 동안에는 pending을 보인다 */
  submit?: { label: string; pending: string; isDestructive?: boolean };
};

/** 칸이 많아 넘치면 칸만 스크롤하고 버튼은 늘 보인다. */
export function DialogForm({
  ref,
  isSaving,
  failure,
  submit = { label: '저장', pending: '저장하는 중' },
  onSubmit,
  children,
}: DialogFormProps) {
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
        <Button type="submit" variant={submit.isDestructive ? 'destructive' : 'default'}>
          {isSaving ? submit.pending : submit.label}
        </Button>
      </div>
    </form>
  );
}
