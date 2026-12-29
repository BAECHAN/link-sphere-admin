import { Textarea } from '@baechan/ui/atoms/textarea';
import { CharacterCount } from '@baechan/ui/elements/CharacterCount';
import { FormField } from '@baechan/ui/elements/form/FormField';
import { FormProvider, useForm, useWatch } from 'react-hook-form';

import { DialogForm, FormDialog } from '@/shared/FormDialog';
import { describeModerationFailure, useModerationForm } from '@/shared/moderation/actions';
import { CONTENT_NAMES, type ContentTarget } from '@/shared/moderation/content';
import type { ModerationDialogProps } from '@/shared/moderation/dialog-props';
import { NoticePreview } from '@/shared/moderation/NoticePreview';
import { keptHiddenNotice } from '@/shared/moderation/notices';

import { rejectAppeal } from './reports';

const MAX_ANSWER_LENGTH = 500;

type RejectDialogProps = ModerationDialogProps & { target: ContentTarget; hideId: string };

/** 다시 봐 달라는 요청을 받아들이지 않을 때 이유를 적어 답한다. */
export function RejectDialog({
  target,
  hideId,
  listKey,
  isOpen,
  onClose,
  onClosed,
  onDone,
}: RejectDialogProps) {
  const form = useForm({ defaultValues: { answer: '' } });
  const answer = useWatch({ control: form.control, name: 'answer' });
  const { formRef, failure, isPending, send } = useModerationForm({
    mutationFn: (text: string) => rejectAppeal(hideId, text),
    listKey,
    describeError: (error) => describeModerationFailure(error, target.type, '답을 보내지'),
    onDone: () => onDone('그대로 두기로 했어요.'),
    onClose,
  });
  const submit = form.handleSubmit((values) => send(values.answer.trim()));

  return (
    <FormDialog
      title="그대로 숨겨 둘까요?"
      description={`글쓴이에게 보일 설명을 적어 주세요. ${CONTENT_NAMES[target.type]} 위에 그대로 보여요.`}
      isOpen={isOpen}
      onClose={onClose}
      onClosed={onClosed}
    >
      <FormProvider {...form}>
        <DialogForm
          ref={formRef}
          isSaving={isPending}
          failure={failure}
          submit={{ label: '그대로 두기', pending: '보내는 중' }}
          onSubmit={(event) => void submit(event)}
        >
          <FormField name="answer">
            <Textarea
              id="answer"
              aria-label="설명"
              placeholder="예: 할인 링크만 이어서 올린 글이에요."
              className="min-h-20"
              required
              aria-invalid={Boolean(form.formState.errors.answer)}
              aria-describedby="answer-message answer-count"
              {...form.register('answer', {
                validate: (value) => {
                  if (!value.trim()) {
                    return '설명을 적어 주세요.';
                  }

                  return (
                    value.trim().length <= MAX_ANSWER_LENGTH ||
                    `설명은 ${MAX_ANSWER_LENGTH}자까지 쓸 수 있어요.`
                  );
                },
              })}
            />
            <CharacterCount
              id="answer-count"
              className="self-end"
              current={answer.trim().length}
              max={MAX_ANSWER_LENGTH}
            />
          </FormField>
          <NoticePreview notice={keptHiddenNotice(target)} />
        </DialogForm>
      </FormProvider>
    </FormDialog>
  );
}
