import { Patchbay } from './components/Patchbay';
import { TooltipLayer } from './components/Tooltip';
import { ToastHost } from './components/Toasts';
import { DialogHost } from './components/Dialog';

export function App() {
  return (
    <>
      <Patchbay />
      <ToastHost />
      <DialogHost />
      <TooltipLayer />
    </>
  );
}
