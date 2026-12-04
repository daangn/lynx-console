import { lazy, Suspense } from '@lynx-js/react';
import { GlobalPropsPanel } from './components';
import { CustomFloatingButton } from './components/CustomFloatingButton';

// Lazy-import lynx-console only here: separate lazy imports per entry break the lazy bundle
const LynxConsole = lazy(() => import('lynx-console'));

interface DevToolProps {
  useOverlay?: boolean;
  customFloatingButton?: boolean;
}

export const DevTool = ({
  useOverlay = false,
  customFloatingButton = false,
}: DevToolProps) => (
  <Suspense fallback={<text>Loading...</text>}>
    <LynxConsole
      safeAreaInsetBottom={useOverlay ? '34px' : '0px'}
      theme="light"
      useOverlay={useOverlay}
      renderFloatingButton={
        customFloatingButton &&
        (({ open }) => <CustomFloatingButton open={open} />)
      }
      initialPosition={{ right: 30, bottom: 200 }}
      customTabs={[
        {
          key: 'track',
          label: 'Track',
          filter: /^track /,
        },
        {
          key: 'debug',
          label: 'Debug',
          renderContent: () => (
            <view className="app-debugPanel">
              <GlobalPropsPanel />
            </view>
          ),
        },
      ]}
    />
  </Suspense>
);
