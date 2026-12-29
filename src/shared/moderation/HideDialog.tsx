import { Label } from '@baechan/ui/atoms/label';
import { Textarea } from '@baechan/ui/atoms/textarea';
import { CharacterCount } from '@baechan/ui/elements/CharacterCount';
import { FormField } from '@baechan/ui/elements/form/FormField';
import { FormRadioGroup } from '@baechan/ui/elements/form/FormRadioGroup';
import { FormProvider, useForm, useWatch } from 'react-hook-form';

import { DialogForm, FormDialog } from '@/shared/FormDialog';

import {
  deleteContent,
  describeModerationFailure,
  hideContent,
  useModerationForm,
} from './actions';
import {
  CONTENT_NAMES,
  type ContentTarget,
  HIDE_REASON_LABELS,
  type HideReason,
  REPORT_REASON_LABELS,
} from './content';
import type { ModerationDialogProps } from './dialog-props';
import { NoticePreview } from './NoticePreview';
import { deletedNotice, hiddenNotice } from './notices';

const MAX_NOTE_LENGTH = 500;

/** 불법촬영물은 숨기지 않고 완전히 지운다 */
const ILLEGAL = 'NONCONSENSUAL_IMAGE';

type Reason = HideReason | typeof ILLEGAL;

const REASON_OPTIONS: { value: Reason; label: string }[] = [
  { value: 'SPAM', label: HIDE_REASON_LABELS.SPAM },
  { value: 'ABUSE', label: HIDE_REASON_LABELS.ABUSE },
  { value: 'SEXUAL', label: HIDE_REASON_LABELS.SEXUAL },
  { value: ILLEGAL, label: REPORT_REASON_LABELS[ILLEGAL] },
  { value: 'PRIVACY', label: HIDE_REASON_LABELS.PRIVACY },
  { value: 'FRAUD', label: HIDE_REASON_LABELS.FRAUD },
  { value: 'SELF_HARM', label: HIDE_REASON_LABELS.SELF_HARM },
  { value: 'RIGHTS', label: HIDE_REASON_LABELS.RIGHTS },
];

type HideValues = { reason: Reason | ''; note: string };

type HideDialogProps = ModerationDialogProps & {
  target: ContentTarget;
  /** 함께 처리될 신고 수. 모르면 비운다 */
  reportCount?: number;
};

export function HideDialog({
  target,
  reportCount,
  listKey,
  isOpen,
  onClose,
  onClosed,
  onDone,
}: HideDialogProps) {
  const form = useForm<HideValues>({ defaultValues: { reason: '', note: '' } });
  const [reason, note] = useWatch({ control: form.control, name: ['reason', 'note'] });
  const isIllegal = reason === ILLEGAL;
  const name = CONTENT_NAMES[target.type];
  const { formRef, failure, isPending, send } = useModerationForm({
    mutationFn: (values: { reason: Reason; note: string }) =>
      values.reason === ILLEGAL
        ? deleteContent(target)
        : hideContent(target, { reason: values.reason, note: values.note.trim() || undefined }),
    listKey,
    describeError: (error) =>
      describeModerationFailure(error, target.type, isIllegal ? '지우지' : '숨기지'),
    onDone: () =>
      onDone(isIllegal ? `${name}을 완전히 지웠어요.` : `${name}을 숨겼어요.`, isIllegal),
    onClose,
  });
  const submit = form.handleSubmit((values) => {
    if (values.reason) {
      send({ reason: values.reason, note: values.note });
    }
  });

  // 고르는 칸은 부품이 스스로 등록한다. 여기서는 규칙만 더한다
  form.register('reason', { required: '숨기는 이유를 골라 주세요.' });

  return (
    <FormDialog
      title={isIllegal ? `이 ${name}을 완전히 지울까요?` : `이 ${name}을 숨길까요?`}
      description={describeResult(isIllegal, reportCount)}
      isOpen={isOpen}
      onClose={onClose}
      onClosed={onClosed}
    >
      <FormProvider {...form}>
        <DialogForm
          ref={formRef}
          isSaving={isPending}
          failure={failure}
          submit={
            isIllegal
              ? { label: '완전히 지우기', pending: '지우는 중', isDestructive: true }
              : { label: '숨기기', pending: '숨기는 중' }
          }
          onSubmit={(event) => void submit(event)}
        >
          <FormRadioGroup
            name="reason"
            label="숨기는 이유"
            columns={2}
            options={REASON_OPTIONS}
            // 보내는 사이 이유를 바꾸면 창의 글이 보낸 것과 달라진다
            disabled={isPending}
          />
          {isIllegal && (
            <p
              role="status"
              className="rounded-md bg-bg-critical-weak px-3 py-2 text-sm text-fg-neutral"
            >
              숨기지 않고 완전히 지워요. 되돌릴 수 없어요.
            </p>
          )}
          {reason && (
            <NoticePreview
              notice={
                reason === ILLEGAL ? deletedNotice(target.type) : hiddenNotice(target, reason)
              }
            />
          )}
          {!isIllegal && (
            <FormField name="note">
              <Label htmlFor="note" className="gap-1">
                메모
                <span className="font-normal text-fg-neutral-muted">
                  (나만 봐요, 안 적어도 돼요)
                </span>
              </Label>
              <Textarea
                id="note"
                className="min-h-16"
                aria-invalid={Boolean(form.formState.errors.note)}
                aria-describedby="note-message note-count"
                {...form.register('note', {
                  validate: (value) =>
                    value.trim().length <= MAX_NOTE_LENGTH ||
                    `메모는 ${MAX_NOTE_LENGTH}자까지 쓸 수 있어요.`,
                })}
              />
              <CharacterCount
                id="note-count"
                className="self-end"
                current={note.trim().length}
                max={MAX_NOTE_LENGTH}
              />
            </FormField>
          )}
        </DialogForm>
      </FormProvider>
    </FormDialog>
  );
}

function describeResult(isIllegal: boolean, reportCount?: number) {
  if (reportCount) {
    const reports = `신고 ${reportCount}건은 처리한 것으로 바뀌어요.`;

    return isIllegal ? reports : `글쓴이만 볼 수 있게 되고, ${reports}`;
  }

  const reports = '처리 전인 신고가 있으면 함께 처리한 것으로 바뀌어요.';

  return isIllegal ? reports : `글쓴이만 볼 수 있게 돼요. ${reports}`;
}
