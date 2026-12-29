import {Platform} from 'react-native';
import {getBackendDevicesInfo} from 'llama.rn';

import {
  getDeviceOptions,
  isGpuAvailable,
  isVulkanAvailable,
  isVulkanDevice,
  resolveDeviceSelection,
  validateModelQuantizationForDevice,
} from '../deviceSelection';

const discover = getBackendDevicesInfo as jest.Mock;
const device = (deviceName: string) => ({
  backend: 'HTP',
  type: 'accel',
  deviceName,
  maxMemorySize: 0,
});

describe('Hexagon device selection', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    Platform.OS = 'android';
    discover.mockReset().mockResolvedValue([]);
  });

  afterEach(() => {
    Platform.OS = originalOS;
  });

  it.each([
    [['HTP0', 'HTP1', 'HTP2', 'HTP3', 'HTP4', 'HTP5'], 'HTP0'],
    [['HTP3'], 'HTP3'],
    [['HTP2', 'HTP0'], 'HTP2'],
    [['', 'HTP*', 'HTP?', 'HTP3'], 'HTP3'],
  ])(
    'selects the first exact runtime name from %j',
    async (names, expected) => {
      const devices = (names as string[]).map(device);
      discover.mockResolvedValue(devices);
      const option = (await getDeviceOptions()).find(o => o.id === 'hexagon');
      expect(option).toMatchObject({
        devices: [expected],
        deviceInfo: devices.find(d => d.deviceName === expected),
        n_gpu_layers: 99,
        default_flash_attn_type: 'off',
        valid_flash_attn_types: ['auto', 'on', 'off'],
        experimental: true,
      });
      expect(
        await resolveDeviceSelection({devices: ['HTP*'], n_gpu_layers: 37}),
      ).toEqual({devices: [expected], n_gpu_layers: 37});
    },
  );

  it.each([undefined, [], [device('HTP*')], [{deviceName: undefined}]])(
    'keeps CPU available when discovery returns %j',
    async devices => {
      discover.mockResolvedValue(devices);
      expect((await getDeviceOptions()).map(o => o.id)).toEqual(['cpu']);
      expect(
        await resolveDeviceSelection({devices: ['HTP*'], n_gpu_layers: 99}),
      ).toEqual({devices: ['CPU'], n_gpu_layers: 0});
    },
  );

  it('falls back to CPU after discovery rejects', async () => {
    const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
    discover.mockRejectedValue(new Error('Discovery failed'));
    expect((await getDeviceOptions()).map(o => o.id)).toEqual(['cpu']);
    expect(
      await resolveDeviceSelection({devices: ['HTP*'], n_gpu_layers: 99}),
    ).toEqual({devices: ['CPU'], n_gpu_layers: 0});
    warning.mockRestore();
  });

  it.each([{devices: undefined}, {devices: []}, {devices: ['CPU']}])(
    'resolves Android CPU selection $devices without inherited GPU offloading',
    async ({devices}) => {
      const selection = {devices, n_gpu_layers: 99};
      expect(await resolveDeviceSelection(selection)).toEqual({
        devices: ['CPU'],
        n_gpu_layers: 0,
      });
      expect(selection).toEqual({devices, n_gpu_layers: 99});
      expect(discover).not.toHaveBeenCalled();
    },
  );

  it('preserves an OpenCL selection without discovery', async () => {
    const selection = {devices: ['Adreno (TM) 840'], n_gpu_layers: 23};
    expect(await resolveDeviceSelection(selection)).toEqual(selection);
    expect(discover).not.toHaveBeenCalled();
  });

  it('preserves iOS options and skips HTP resolution', async () => {
    Platform.OS = 'ios';
    const selection = {devices: ['HTP*'], n_gpu_layers: 23};
    expect(await resolveDeviceSelection(selection)).toEqual(selection);
    expect((await getDeviceOptions()).map(o => o.devices)).toEqual([
      undefined,
      ['Metal'],
      ['CPU'],
    ]);
    expect(discover).not.toHaveBeenCalled();
  });

  it.each([{devices: undefined}, {devices: []}, {devices: ['CPU']}])(
    'preserves iOS selection $devices',
    async ({devices}) => {
      Platform.OS = 'ios';
      const selection = {devices, n_gpu_layers: 99};
      expect(await resolveDeviceSelection(selection)).toEqual(selection);
      expect(discover).not.toHaveBeenCalled();
    },
  );

  it('preserves the discovered OpenCL option', async () => {
    discover.mockResolvedValue([
      {...device('Adreno (TM) 840'), type: 'gpu', backend: 'OpenCL'},
    ]);
    expect((await getDeviceOptions()).find(o => o.id === 'gpu')).toMatchObject({
      devices: ['Adreno (TM) 840'],
      n_gpu_layers: 99,
      default_flash_attn_type: 'off',
      valid_flash_attn_types: ['auto', 'on', 'off'],
    });
  });
});

describe('Vulkan device selection', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    Platform.OS = 'android';
    discover.mockReset().mockResolvedValue([]);
  });

  afterEach(() => {
    Platform.OS = originalOS;
  });

  it.each([
    {backend: 'Vulkan', type: 'igpu', deviceName: 'Vulkan0', maxMemorySize: 0},
    {backend: 'vulkan', type: 'gpu', deviceName: 'Vulkan1', maxMemorySize: 0},
  ])('detects Vulkan device %j', async vulkanDev => {
    expect(isVulkanDevice(vulkanDev)).toBe(true);
    discover.mockResolvedValue([vulkanDev]);
    const options = await getDeviceOptions();
    expect(options.map(o => o.id)).toEqual(['cpu', 'vulkan']);
    expect(options[1]).toMatchObject({
      id: 'vulkan',
      devices: [vulkanDev.deviceName],
      n_gpu_layers: 99,
      default_flash_attn_type: 'auto',
      valid_flash_attn_types: ['auto', 'on', 'off'],
      experimental: true,
    });
    expect(await isVulkanAvailable()).toBe(true);
    expect(await isGpuAvailable()).toBe(true);
  });

  it('coexists with OpenCL and Hexagon options on Android', async () => {
    discover.mockResolvedValue([
      {
        backend: 'OpenCL',
        type: 'gpu',
        deviceName: 'Adreno (TM) 840',
        maxMemorySize: 0,
      },
      {
        backend: 'Vulkan',
        type: 'igpu',
        deviceName: 'Vulkan0',
        maxMemorySize: 0,
      },
      {backend: 'HTP', type: 'accel', deviceName: 'HTP0', maxMemorySize: 0},
    ]);
    const options = await getDeviceOptions();
    expect(options.map(o => o.id)).toEqual(['cpu', 'gpu', 'vulkan', 'hexagon']);
  });

  it('resolves saved vulkan selection to discovered device or falls back to CPU', async () => {
    discover.mockResolvedValue([
      {
        backend: 'Vulkan',
        type: 'igpu',
        deviceName: 'Vulkan0',
        maxMemorySize: 0,
      },
    ]);
    expect(
      await resolveDeviceSelection({devices: ['Vulkan9'], n_gpu_layers: 42}),
    ).toEqual({devices: ['Vulkan0'], n_gpu_layers: 42});

    discover.mockResolvedValue([]);
    expect(
      await resolveDeviceSelection({devices: ['Vulkan0'], n_gpu_layers: 99}),
    ).toEqual({devices: ['CPU'], n_gpu_layers: 0});
  });

  it('validates all quantizations as supported on Vulkan', async () => {
    const vulkanOption = {
      id: 'vulkan' as const,
      label: 'GPU (Vulkan)',
      description: 'Vulkan',
      devices: ['Vulkan0'],
      n_gpu_layers: 99,
      default_flash_attn_type: 'auto' as const,
      valid_flash_attn_types: ['auto', 'on', 'off'] as Array<
        'auto' | 'on' | 'off'
      >,
      platform: 'android' as const,
    };
    expect(
      validateModelQuantizationForDevice('model-Q4_K_M.gguf', vulkanOption),
    ).toEqual({valid: true});
    expect(
      validateModelQuantizationForDevice('model-Q8_0.gguf', vulkanOption),
    ).toEqual({valid: true});
  });
});
