import { Textarea } from '@baechan/ui/atoms/textarea';
import { CharacterCount } from '@baechan/ui/elements/CharacterCount';
import { FormField } from '@baechan/ui/elements/form/FormField';
import { useRef, useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';

import { describeFailure, notifyFailure } from '@/shared/failures';
import { DialogForm } from '@/shared/FormDialog';

import { type FeedBot, useSaveTopic } from './feed';

const MAX_TOPIC_LENGTH = 300;

/** 서버와 같이 앞뒤 공백을 빼고, 이모지도 한 글자로 센다. */
const lengthOf = (topic: string) => [...topic.trim()].length;

type TopicFormProps = {
  bot: FeedBot;
  onClose: () => void;
  onSaved: () => void;
};

export function TopicForm({ bot, onClose, onSaved }: TopicFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [failure, setFailure] = useState<string>();
  const form = useForm({ defaultValues: { topic: bot.topic } });
  const topic = useWatch({ control: form.control, name: 'topic' });
  const save = useSaveTopic(bot.id, {
    onSuccess: () => {
      onSaved();

      if (formRef.current) {
        onClose();
      }
    },
    onError: (error) => {
      const message = describeFailure(error, '저장하지');

      // 저장하는 사이 창을 닫았으면 창 안에 보일 수 없다
      if (formRef.current) {
        setFailure(message);
      } else {
        notifyFailure(error, message);
      }
    },
  });
  const submit = form.handleSubmit((values) => {
    if (save.isPending) {
      return;
    }

    setFailure(undefined);
    save.mutate(values.topic.trim());
  });

  return (
    <FormProvider {...form}>
      <DialogForm
        ref={formRef}
        isSaving={save.isPending}
        failure={failure}
        onSubmit={(event) => void submit(event)}
      >
        <FormField
          name="topic"
          label="관심사"
          required
          description="AI가 이 글을 보고 봇이 올릴 글을 골라요."
        >
          <Textarea
            id="topic"
            rows={5}
            required
            aria-invalid={Boolean(form.formState.errors.topic)}
            aria-describedby="topic-message topic-count"
            {...form.register('topic', {
              validate: (value) => {
                if (lengthOf(value) === 0) {
                  return '관심사를 넣어 주세요.';
                }

                return (
                  lengthOf(value) <= MAX_TOPIC_LENGTH ||
                  `관심사는 ${MAX_TOPIC_LENGTH}자까지 쓸 수 있어요.`
                );
              },
            })}
          />
          <CharacterCount
            id="topic-count"
            className="self-end"
            current={lengthOf(topic)}
            max={MAX_TOPIC_LENGTH}
            suffix="자"
          />
        </FormField>
      </DialogForm>
    </FormProvider>
  );
}
