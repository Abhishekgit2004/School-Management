export type ApplicationLifecycleState = 'starting' | 'ready' | 'draining';

let lifecycleState: ApplicationLifecycleState = 'starting';
let changedAt = new Date();

export const getLifecycleState = (): { state: ApplicationLifecycleState; changedAt: string } => ({
  state: lifecycleState,
  changedAt: changedAt.toISOString(),
});

const setLifecycleState = (state: ApplicationLifecycleState): void => {
  lifecycleState = state;
  changedAt = new Date();
};

export const markApplicationReady = (): void => setLifecycleState('ready');
export const markApplicationDraining = (): void => setLifecycleState('draining');
