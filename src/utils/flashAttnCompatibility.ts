/**
 * Flash Attention compatibility validation utilities
 * Based on llama.cpp backend and cache type compatibility matrix
 */

import {Platform} from 'react-native';
import {CacheType, DraftConfig} from './types';
import {getAvailableDevices} from './deviceSelection';

export type FlashAttnType = 'auto' | 'on' | 'off';
export type BackendType =
  | 'metal'
  | 'opencl'
  | 'vulkan'
  | 'hexagon'
  | 'cpu'
  | 'blas';

/**
 * The flash-attention type a load sends when the user has not set one.
 */
export function defaultFlashAttnType(
  draftMode: DraftConfig['mode'],
): FlashAttnType {
  if (draftMode === 'paired') {
    return 'off';
  }
  if (draftMode === 'embedded') {
    return 'auto';
  }
  return Platform.OS === 'ios' ? 'auto' : 'off';
}

/**
 * Determines the backend type based ONLY on the devices array
 * When devices is undefined (auto mode), checks available hardware on Android
 */
export async function inferBackendType(
  devices?: string[],
): Promise<BackendType> {
  // Explicit device specified
  if (devices && devices.length > 0) {
    const primaryDevice = devices[0];
    const deviceLower = primaryDevice.toLowerCase();

    // Metal backend (iOS)
    if (deviceLower === 'metal') {
      return 'metal';
    }

    // CPU backend (explicit CPU selection)
    if (deviceLower === 'cpu') {
      return 'cpu';
    }

    // Hexagon NPU (Android Qualcomm)
    if (primaryDevice.startsWith('HTP')) {
      return 'hexagon';
    }

    // Vulkan GPU backend (e.g., "Vulkan0")
    if (deviceLower.startsWith('vulkan')) {
      return 'vulkan';
    }

    // Any other device on Android is assumed to be GPU (OpenCL)
    // (e.g., "Adreno 730", "GPUOpenCL", etc.)
    if (Platform.OS === 'android') {
      return 'opencl';
    }

    // Fallback to cpu for unknown devices (on iOS)
    return 'cpu';
  }

  // No devices specified = auto-select
  // iOS: Always uses Metal
  if (Platform.OS === 'ios') {
    return 'metal';
  }

  // Android: Check what's actually available
  // Auto mode will use OpenCL or Vulkan if available, otherwise CPU
  const availableDevices = await getAvailableDevices();
  const hasOpenCL = availableDevices.some(
    d =>
      !(
        d.backend?.toLowerCase() === 'vulkan' ||
        d.deviceName?.toLowerCase().startsWith('vulkan')
      ) &&
      (d.backend?.toLowerCase() === 'opencl' || d.type === 'gpu'),
  );
  if (hasOpenCL) {
    return 'opencl';
  }

  const hasVulkan = availableDevices.some(
    d =>
      d.backend?.toLowerCase() === 'vulkan' ||
      d.deviceName?.toLowerCase().startsWith('vulkan'),
  );
  if (hasVulkan) {
    return 'vulkan';
  }

  return 'cpu'; // Fallback to CPU when no GPU
}

/**
 * Check if a cache type is quantized (not F16/F32/BF16)
 */
function isQuantizedCacheType(cacheType: CacheType | string): boolean {
  // F16, F32, and BF16 are non-quantized, everything else is quantized
  return (
    cacheType !== CacheType.F16 &&
    cacheType !== CacheType.F32 &&
    cacheType !== CacheType.BF16 &&
    cacheType !== 'f16' &&
    cacheType !== 'f32' &&
    cacheType !== 'bf16'
  );
}

/**
 * Validates if cache_type_v is safe with the given flash attention configuration
 */
export function isCacheTypeVSafe(
  cacheTypeV: CacheType | string,
  flashAttnType: FlashAttnType,
  backend: BackendType,
): {safe: boolean; reason?: string} {
  // Check if this is a quantized cache type
  const isQuantizedV = isQuantizedCacheType(cacheTypeV);

  if (!isQuantizedV) {
    // F16 and F32 are always safe regardless of flash attention or backend
    return {safe: true};
  }

  // Quantized V cache REQUIRES flash attention to be enabled
  if (flashAttnType === 'off') {
    return {
      safe: false,
      reason: 'Quantized V cache requires flash attention to be enabled',
    };
  }

  // flash_attn: 'on' or 'auto' + quantized V
  // In llama.cpp b13679, llama-context.cpp promotes 'auto' to 'on' whenever V cache is quantized.
  if (backend === 'opencl') {
    const isSupportedOpenCLV =
      cacheTypeV === CacheType.Q8_0 ||
      cacheTypeV === CacheType.Q4_0 ||
      cacheTypeV === 'q8_0' ||
      cacheTypeV === 'q4_0';
    if (isSupportedOpenCLV) {
      return {safe: true};
    }
    return {
      safe: false,
      reason:
        'OpenCL flash attention only supports F16, F32, Q8_0, and Q4_0 V cache',
    };
  }

  if (backend === 'hexagon') {
    const isSupportedHexagonV =
      cacheTypeV === CacheType.Q8_0 || cacheTypeV === 'q8_0';
    if (isSupportedHexagonV) {
      return {safe: true};
    }
    return {
      safe: false,
      reason: 'Hexagon flash attention only supports F16 and Q8_0 V cache',
    };
  }

  // Metal, Vulkan, CPU, BLAS: safe with all quantized V types
  return {safe: true};
}

/**
 * Validates if cache_type_k is safe with the given flash attention configuration
 */
export function isCacheTypeKSafe(
  _cacheTypeK: CacheType | string,
  _flashAttnType: FlashAttnType,
  _backend: BackendType,
): {safe: boolean; reason?: string} {
  // Cache type K is generally safe with all flash attention modes
  // Only potential issue is block size alignment, which is model-specific
  // and not something we can validate at settings time

  // For safety, we allow all combinations for K
  return {safe: true};
}

/**
 * Get allowed cache type V options based on current configuration
 */
export function getAllowedCacheTypeVOptions(
  flashAttnType: FlashAttnType,
  backend: BackendType,
): Array<{
  value: CacheType;
  label: string;
  disabled: boolean;
  reason?: string;
}> {
  const allOptions = [
    {value: CacheType.F16, label: 'F16 (Default)'},
    {value: CacheType.BF16, label: 'BF16'},
    {value: CacheType.F32, label: 'F32'},
    {value: CacheType.Q8_0, label: 'Q8_0'},
    {value: CacheType.Q5_1, label: 'Q5_1'},
    {value: CacheType.Q5_0, label: 'Q5_0'},
    {value: CacheType.Q4_1, label: 'Q4_1'},
    {value: CacheType.Q4_0, label: 'Q4_0'},
    {value: CacheType.IQ4_NL, label: 'IQ4_NL'},
  ];

  return allOptions.map(option => {
    const validation = isCacheTypeVSafe(option.value, flashAttnType, backend);
    return {
      ...option,
      disabled: !validation.safe,
      reason: validation.reason,
    };
  });
}

/**
 * Get allowed cache type K options based on current configuration
 */
export function getAllowedCacheTypeKOptions(
  flashAttnType: FlashAttnType,
  backend: BackendType,
): Array<{
  value: CacheType;
  label: string;
  disabled: boolean;
  reason?: string;
}> {
  const allOptions = [
    {value: CacheType.F16, label: 'F16 (Default)'},
    {value: CacheType.BF16, label: 'BF16'},
    {value: CacheType.F32, label: 'F32'},
    {value: CacheType.Q8_0, label: 'Q8_0'},
    {value: CacheType.Q5_1, label: 'Q5_1'},
    {value: CacheType.Q5_0, label: 'Q5_0'},
    {value: CacheType.Q4_1, label: 'Q4_1'},
    {value: CacheType.Q4_0, label: 'Q4_0'},
    {value: CacheType.IQ4_NL, label: 'IQ4_NL'},
  ];

  return allOptions.map(option => {
    const validation = isCacheTypeKSafe(option.value, flashAttnType, backend);
    return {
      ...option,
      disabled: !validation.safe,
      reason: validation.reason,
    };
  });
}
