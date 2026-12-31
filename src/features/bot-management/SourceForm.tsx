import { Button } from '@baechan/ui/atoms/button';
import { Input } from '@baechan/ui/atoms/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@baechan/ui/atoms/select';
import { FormField } from '@baechan/ui/elements/form/FormField';
import { useRef, useState } from 'react';
import { FormProvider, useController, useForm, useWatch } from 'react-hook-form';

import type { components } from '@/api/openapi.gen';
import { notifyFailure } from '@/shared/failures';
import { DialogForm } from '@/shared/FormDialog';

import { describeCheckFailure, describeSourceFailure, describeUrlFailure } from './failures';
import { type FeedBot, type SourceValues, useCheckSource, useSaveSource } from './feed';
import type { FeedSource } from './source-status';

const MAX_NAME_LENGTH = 100;

type SourceFormProps = {
  /** 없으면 새로 추가한다 */
  source?: FeedSource;
  bots: FeedBot[];
  /** 추가할 때 미리 골라 둘 봇 */
  defaultBotId?: string;
  onClose: () => void;
  onSaved: (values: SourceValues) => void;
  onListed: (source: FeedSource) => void;
};

export function SourceForm({
  source,
  bots,
  defaultBotId = '',
  onClose,
  onSaved,
  onListed,
}: SourceFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  /** 확인하면서 미리 채운 이름. 관리자가 고치지 않았으면 다시 확인할 때 바꿔 준다 */
  const filledName = useRef('');
  const [failure, setFailure] = useState<string>();
  const form = useForm<SourceValues>({
    defaultValues: {
      url: source?.url ?? '',
      name: source?.name ?? '',
      botId: source?.botId ?? defaultBotId,
    },
  });
  const { control, register, getValues, setValue, setError, clearErrors, formState } = form;
  const check = useCheckSource();
  const save = useSaveSource({
    onSuccess: () => {
      onSaved(trimmed(getValues()));

      if (formRef.current) {
        onClose();
      }
    },
    onError: (error) => {
      const urlFailure = describeUrlFailure(error);
      const message = urlFailure ?? describeSourceFailure(error, '저장하지');

      // 저장하는 사이 창을 닫았으면 창 안에 보일 수 없다
      if (!formRef.current) {
        notifyFailure(error, message);
      } else if (urlFailure) {
        setError('url', { message }, { shouldFocus: true });
      } else {
        setFailure(message);
      }
    },
    onListed,
  });
  const url = useWatch({ control, name: 'url' }).trim();
  // 주소를 고치면 앞서 확인한 결과는 다른 주소의 것이다
  const found = check.variables === url ? check.data : undefined;
  const isChecking = check.isPending && check.variables === url;
  const needsCheck = !found && url !== source?.url;

  const runCheck = () => {
    if (!url) {
      setError('url', { message: '주소를 넣어 주세요.' }, { shouldFocus: true });

      return;
    }

    if (isChecking) {
      return;
    }

    clearErrors('url');
    check.mutate(url, {
      onSuccess: ({ name }) => {
        const written = getValues('name').trim();

        if (isStale(url) || !name || (written && written !== filledName.current)) {
          return;
        }

        filledName.current = name;
        setValue('name', name, { shouldValidate: formState.isSubmitted });
      },
      onError: (error) => {
        if (!isStale(url)) {
          setError('url', { message: describeCheckFailure(error) }, { shouldFocus: true });
        }
      },
    });
  };
  /** 확인하는 사이 주소를 고쳤는지 */
  const isStale = (checkedUrl: string) => getValues('url').trim() !== checkedUrl;

  const submit = form.handleSubmit((values) => {
    if (save.isPending) {
      return;
    }

    setFailure(undefined);
    save.mutate({ id: source?.id, ...trimmed(values) });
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
          name="url"
          label="주소"
          required
          description="블로그나 유튜브 채널 주소, 피드(RSS) 주소를 넣고 확인을 눌러 주세요."
        >
          <div className="flex gap-2">
            <Input
              id="url"
              type="url"
              required
              maxLength={2_000}
              autoComplete="off"
              placeholder="https://"
              aria-invalid={Boolean(formState.errors.url)}
              aria-describedby="url-message"
              {...register('url', {
                onChange: () => clearErrors('url'),
                validate: (value) => {
                  if (!value.trim()) {
                    return '주소를 넣어 주세요.';
                  }

                  return needsCheck ? '확인을 먼저 눌러 주세요.' : true;
                },
              })}
              onKeyDown={(event) => {
                // 확인하지 않은 주소에서 Enter를 누르면 저장 대신 확인한다
                if (event.key === 'Enter' && needsCheck) {
                  event.preventDefault();
                  runCheck();
                }
              }}
            />
            <Button type="button" variant="outline" className="shrink-0" onClick={runCheck}>
              {isChecking ? '확인하는 중' : '확인'}
            </Button>
          </div>
        </FormField>
        <div role="status">{found && <FoundFeed feed={found} />}</div>
        <FormField name="name" label="이름" required>
          <Input
            id="name"
            required
            autoComplete="off"
            aria-invalid={Boolean(formState.errors.name)}
            aria-describedby={formState.errors.name && 'name-message'}
            {...register('name', {
              validate: (value) => {
                const { length } = [...value.trim()];

                if (length === 0) {
                  return '이름을 넣어 주세요.';
                }

                return length <= MAX_NAME_LENGTH || `이름은 ${MAX_NAME_LENGTH}자까지 쓸 수 있어요.`;
              },
            })}
          />
        </FormField>
        <BotField
          bots={bots}
          description={source && '봇을 바꿔도 이미 올린 글의 작성자는 그대로예요.'}
        />
      </DialogForm>
    </FormProvider>
  );
}

const trimmed = ({ url, name, botId }: SourceValues): SourceValues => ({
  url: url.trim(),
  name: name.trim(),
  botId,
});

type FoundFeedProps = {
  feed: components['schemas']['FeedSourceCheckResponse'];
};

function FoundFeed({ feed }: FoundFeedProps) {
  return (
    <div className="rounded-lg bg-bg-neutral-weak p-3 text-sm">
      <p className="font-medium">읽을 수 있는 주소예요</p>
      <p className="mt-0.5 text-xs break-all text-fg-neutral-muted">{feed.url}</p>
      <p className="mt-3 text-xs text-fg-neutral-muted">최근 글</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-4">
        {feed.recentTitles.map((title, index) => (
          <li key={index} className="wrap-anywhere">
            {title}
          </li>
        ))}
      </ul>
    </div>
  );
}

type BotFieldProps = {
  bots: FeedBot[];
  description?: string;
};

function BotField({ bots, description }: BotFieldProps) {
  const {
    field: { ref, value, onChange },
    fieldState: { invalid },
  } = useController<SourceValues, 'botId'>({
    name: 'botId',
    rules: { required: '봇을 골라 주세요.' },
  });

  return (
    <FormField name="botId" label="글을 올릴 봇" required description={description}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id="botId"
          className="w-full"
          ref={ref}
          aria-required
          aria-invalid={invalid}
          aria-describedby={invalid || description ? 'botId-message' : undefined}
        >
          <SelectValue placeholder="봇 고르기" />
        </SelectTrigger>
        <SelectContent>
          {bots.map(({ id, nickname }) => (
            <SelectItem key={id} value={id}>
              {nickname}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}
