import assert from 'node:assert/strict';
import { test } from 'node:test';

import AmcrestPlugin from './index.js';

import type {
  CameraDevice,
  DeviceStorage,
  LoggerService,
  PluginAPI,
} from '@camera.ui/sdk';

/**
 * A plugin and a way to make devices for it. The devices have no connection
 * settings, so initialize() returns before it touches the network; `log`
 * records which controllers were destroyed.
 */
function harness(): {
  plugin: AmcrestPlugin;
  device: (id: string, name: string) => CameraDevice;
  log: string[];
} {
  const log: string[] = [];
  const noop = (): void => {};
  const logger = {
    log: (...parts: unknown[]) => log.push(parts.join(' ')),
    warn: noop,
    error: noop,
    attention: noop,
    debug: noop,
  } as unknown as LoggerService;

  return {
    plugin: new AmcrestPlugin(
      logger,
      { on: noop } as unknown as PluginAPI,
      {} as unknown as DeviceStorage<Record<string, never>>,
    ),
    device: (id, name) =>
      ({
        id,
        name,
        logger,
        createStorage: () => ({ values: {}, save: async () => {} }),
      }) as unknown as CameraDevice,
    log,
  };
}

test('a camera added again destroys the controller it replaces', async () => {
  const h = harness();

  await h.plugin.configureCameras([h.device('cam-1', 'first')]);
  await h.plugin.onCameraAdded(h.device('cam-1', 'second'));
  assert.deepEqual(h.log, ['Amcrest camera destroyed: first']);

  await h.plugin.onCameraReleased('cam-1');
  assert.deepEqual(h.log, [
    'Amcrest camera destroyed: first',
    'Amcrest camera destroyed: second',
  ]);
});

test('adding a different camera leaves the others running', async () => {
  const h = harness();

  await h.plugin.configureCameras([h.device('cam-1', 'first')]);
  await h.plugin.onCameraAdded(h.device('cam-2', 'second'));

  assert.deepEqual(h.log, []);
});
