import { Toaster } from '@baechan/ui/atoms/sonner';
import { TooltipProvider } from '@baechan/ui/atoms/tooltip';
import { KO_UI_TEXTS } from '@baechan/ui/texts/ko-ui-texts';
import { UiTextsProvider } from '@baechan/ui/texts/UiTextsProvider';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { ThemeProvider } from 'next-themes';

import type { createAppRouter } from './router';

type AppProps = {
  router: ReturnType<typeof createAppRouter>;
};

export function App({ router }: AppProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <UiTextsProvider texts={KO_UI_TEXTS}>
        <TooltipProvider>
          <QueryClientProvider client={router.options.context.queryClient}>
            <RouterProvider router={router} />
          </QueryClientProvider>
          <Toaster />
        </TooltipProvider>
      </UiTextsProvider>
    </ThemeProvider>
  );
}
