import { ToggleButton } from '@baechan/ui/elements/ToggleButton';
import { cn } from '@baechan/ui/lib/tailwind/utils';

type TabBarProps<Id extends string> = {
  /** 화면 읽기 프로그램이 읽을 묶음의 이름 */
  label: string;
  /** 전체 탭은 id가 없다 */
  tabs: { id?: Id; label: string }[];
  selected?: Id;
  onSelect: (id?: Id) => void;
};

/** 목록에서 볼 것을 하나 고르는 탭 줄. */
export function TabBar<Id extends string>({ label, tabs, selected, onSelect }: TabBarProps<Id>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap border-b border-stroke-neutral-weak"
    >
      {tabs.map((tab) => (
        <ToggleButton
          key={tab.id ?? ''}
          variant="none"
          aria-pressed={tab.id === selected}
          className={cn(
            '-mb-px h-auto rounded-none border-b-2 px-2 py-2.5 text-sm md:px-4',
            tab.id === selected
              ? 'border-fg-neutral font-semibold'
              : 'border-transparent font-normal text-fg-neutral-muted'
          )}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
        </ToggleButton>
      ))}
    </div>
  );
}
