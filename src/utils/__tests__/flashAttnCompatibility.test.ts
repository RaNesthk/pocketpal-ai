/**
 * Flash Attention Compatibility Tests
 * Based on FLASH_ATTN_TEST_MATRIX.md
 */

import {Platform} from 'react-native';
import {
  defaultFlashAttnType,
  inferBackendType,
  isCacheTypeVSafe,
  isCacheTypeKSafe,
  getAllowedCacheTypeVOptions,
  getAllowedCacheTypeKOptions,
  BackendType,
  FlashAttnType,
} from '../flashAttnCompatibility';
import {CacheType} from '../types';

describe('flashAttnCompatibility', () => {
  describe('defaultFlashAttnType', () => {
    const originalOS = Platform.OS;
    const setOS = (os: string) =>
      Object.defineProperty(Platform, 'OS', {
        get: () => os,
        configurable: true,
      });

    afterEach(() => setOS(originalOS));

    it.each([
      ['ios', 'off', 'auto'],
      ['ios', 'embedded', 'auto'],
      ['ios', 'paired', 'off'],
      ['android', 'off', 'off'],
      ['android', 'embedded', 'auto'],
      ['android', 'paired', 'off'],
    ] as const)('on %s with draft mode %s is %s', (os, mode, expected) => {
      setOS(os);

      expect(defaultFlashAttnType(mode)).toBe(expected);
    });
  });

  describe('inferBackendType', () => {
    describe('iOS platform', () => {
      let originalOS: string;

      beforeEach(() => {
        originalOS = Platform.OS;
        Object.defineProperty(Platform, 'OS', {
          get: () => 'ios',
          configurable: true,
        });
      });

      afterEach(() => {
        Object.defineProperty(Platform, 'OS', {
          get: () => originalOS,
          configurable: true,
        });
      });

      it('should return correct backend type on iOS', async () => {
        expect(await inferBackendType()).toBe('metal');
        expect(await inferBackendType([])).toBe('metal');
        expect(await inferBackendType(['CPU'])).toBe('cpu');
        expect(await inferBackendType(undefined)).toBe('metal');
        expect(await inferBackendType(['blah-blah'])).toBe('cpu');
      });
    });

    describe('Android platform', () => {
      let originalOS: string;

      beforeEach(() => {
        originalOS = Platform.OS;
        Object.defineProperty(Platform, 'OS', {
          get: () => 'android',
          configurable: true,
        });
      });

      afterEach(() => {
        Object.defineProperty(Platform, 'OS', {
          get: () => originalOS,
          configurable: true,
        });
      });

      it('should return cpu', async () => {
        expect(await inferBackendType(['CPU'])).toBe('cpu');
        expect(await inferBackendType([])).toBe('cpu');
        expect(await inferBackendType(undefined)).toBe('cpu');
        expect(await inferBackendType()).toBe('cpu');
      });

      it('should return opencl when devices array contains GPU', async () => {
        expect(await inferBackendType(['GPU'])).toBe('opencl');
        expect(await inferBackendType(['GPU:0'])).toBe('opencl');
        expect(await inferBackendType(['blahblah'])).toBe('opencl');
      });

      it('should return hexagon when devices array starts with HTP', async () => {
        expect(await inferBackendType(['HTP'])).toBe('hexagon');
        expect(await inferBackendType(['HTP:0'])).toBe('hexagon');
        expect(await inferBackendType(['HTP:1'])).toBe('hexagon');
      });

      it('should return vulkan when devices array starts with Vulkan', async () => {
        expect(await inferBackendType(['Vulkan0'])).toBe('vulkan');
        expect(await inferBackendType(['vulkan'])).toBe('vulkan');
      });

      it('should infer vulkan in Android auto mode when only Vulkan is available', async () => {
        const {getBackendDevicesInfo} = require('llama.rn');
        (getBackendDevicesInfo as jest.Mock).mockResolvedValueOnce([
          {
            backend: 'Vulkan',
            type: 'igpu',
            deviceName: 'Vulkan0',
            maxMemorySize: 0,
          },
        ]);
        expect(await inferBackendType(undefined)).toBe('vulkan');
      });
    });
  });

  describe('isCacheTypeVSafe', () => {
    describe('Non-quantized cache types (f16/bf16/f32) - Always Safe', () => {
      const testCases: Array<{
        cacheType: CacheType | string;
        flashAttn: FlashAttnType;
        backend: BackendType;
      }> = [
        {cacheType: CacheType.F16, flashAttn: 'auto', backend: 'metal'},
        {cacheType: CacheType.F16, flashAttn: 'on', backend: 'metal'},
        {cacheType: CacheType.F16, flashAttn: 'off', backend: 'metal'},
        {cacheType: CacheType.BF16, flashAttn: 'off', backend: 'vulkan'},
        {cacheType: CacheType.F32, flashAttn: 'auto', backend: 'opencl'},
        {cacheType: CacheType.F32, flashAttn: 'on', backend: 'cpu'},
        {cacheType: CacheType.F32, flashAttn: 'off', backend: 'hexagon'},
        {cacheType: 'f16', flashAttn: 'auto', backend: 'blas'},
        {cacheType: 'bf16', flashAttn: 'off', backend: 'cpu'},
        {cacheType: 'f32', flashAttn: 'off', backend: 'metal'},
      ];

      testCases.forEach(({cacheType, flashAttn, backend}) => {
        it(`should be safe for ${cacheType} with flash_attn=${flashAttn} on ${backend}`, () => {
          const result = isCacheTypeVSafe(cacheType, flashAttn, backend);
          expect(result.safe).toBe(true);
        });
      });
    });

    describe('Quantized V with flash_attn=off - Always Unsafe', () => {
      const testCases: Array<{
        cacheType: CacheType;
        backend: BackendType;
      }> = [
        {cacheType: CacheType.Q8_0, backend: 'metal'},
        {cacheType: CacheType.Q8_0, backend: 'vulkan'},
        {cacheType: CacheType.Q4_0, backend: 'opencl'},
        {cacheType: CacheType.Q5_0, backend: 'cpu'},
        {cacheType: CacheType.Q5_1, backend: 'hexagon'},
        {cacheType: CacheType.IQ4_NL, backend: 'blas'},
      ];

      testCases.forEach(({cacheType, backend}) => {
        it(`should be unsafe for ${cacheType} with flash_attn=off on ${backend}`, () => {
          const result = isCacheTypeVSafe(cacheType, 'off', backend);
          expect(result.safe).toBe(false);
          expect(result.reason).toContain('requires flash attention');
        });
      });
    });

    describe('Quantized V with flash_attn=on', () => {
      it('should be safe for Metal backend', () => {
        const result = isCacheTypeVSafe(CacheType.Q8_0, 'on', 'metal');
        expect(result.safe).toBe(true);
      });

      it('should be safe for Vulkan backend', () => {
        const result = isCacheTypeVSafe(CacheType.Q8_0, 'on', 'vulkan');
        expect(result.safe).toBe(true);
      });

      it('should be safe for CPU backend', () => {
        const result = isCacheTypeVSafe(CacheType.Q8_0, 'on', 'cpu');
        expect(result.safe).toBe(true);
      });

      it('should be safe for BLAS backend', () => {
        const result = isCacheTypeVSafe(CacheType.Q8_0, 'on', 'blas');
        expect(result.safe).toBe(true);
      });

      it.each([CacheType.Q8_0, CacheType.Q4_0])(
        'should be safe for %s on OpenCL backend',
        cacheType => {
          expect(isCacheTypeVSafe(cacheType, 'on', 'opencl').safe).toBe(true);
        },
      );

      it.each([
        CacheType.Q5_0,
        CacheType.Q5_1,
        CacheType.Q4_1,
        CacheType.IQ4_NL,
      ])('should be unsafe for %s on OpenCL backend', cacheType => {
        const result = isCacheTypeVSafe(cacheType, 'on', 'opencl');
        expect(result.safe).toBe(false);
        expect(result.reason).toContain('OpenCL flash attention only supports');
      });

      it('should be safe for Q8_0 on Hexagon backend', () => {
        expect(isCacheTypeVSafe(CacheType.Q8_0, 'on', 'hexagon').safe).toBe(
          true,
        );
      });

      it.each([
        CacheType.Q4_0,
        CacheType.Q4_1,
        CacheType.Q5_0,
        CacheType.Q5_1,
        CacheType.IQ4_NL,
      ])('should be unsafe for %s on Hexagon backend', cacheType => {
        const result = isCacheTypeVSafe(cacheType, 'on', 'hexagon');
        expect(result.safe).toBe(false);
        expect(result.reason).toContain(
          'Hexagon flash attention only supports',
        );
      });
    });

    describe('Quantized V with flash_attn=auto', () => {
      it('should be safe for Metal backend', () => {
        const result = isCacheTypeVSafe(CacheType.Q8_0, 'auto', 'metal');
        expect(result.safe).toBe(true);
      });

      it('should be safe for Vulkan backend', () => {
        const result = isCacheTypeVSafe(CacheType.Q8_0, 'auto', 'vulkan');
        expect(result.safe).toBe(true);
      });

      it('should be safe for CPU backend', () => {
        const result = isCacheTypeVSafe(CacheType.Q8_0, 'auto', 'cpu');
        expect(result.safe).toBe(true);
      });

      it('should be safe for BLAS backend', () => {
        const result = isCacheTypeVSafe(CacheType.Q8_0, 'auto', 'blas');
        expect(result.safe).toBe(true);
      });

      it.each([CacheType.Q8_0, CacheType.Q4_0])(
        'should be safe for %s on OpenCL backend',
        cacheType => {
          expect(isCacheTypeVSafe(cacheType, 'auto', 'opencl').safe).toBe(true);
        },
      );

      it.each([
        CacheType.Q5_0,
        CacheType.Q5_1,
        CacheType.Q4_1,
        CacheType.IQ4_NL,
      ])('should be unsafe for %s on OpenCL backend', cacheType => {
        const result = isCacheTypeVSafe(cacheType, 'auto', 'opencl');
        expect(result.safe).toBe(false);
        expect(result.reason).toContain('OpenCL flash attention only supports');
      });

      it('should be safe for Q8_0 on Hexagon backend', () => {
        expect(isCacheTypeVSafe(CacheType.Q8_0, 'auto', 'hexagon').safe).toBe(
          true,
        );
      });

      it.each([
        CacheType.Q4_0,
        CacheType.Q4_1,
        CacheType.Q5_0,
        CacheType.Q5_1,
        CacheType.IQ4_NL,
      ])('should be unsafe for %s on Hexagon backend', cacheType => {
        const result = isCacheTypeVSafe(cacheType, 'auto', 'hexagon');
        expect(result.safe).toBe(false);
        expect(result.reason).toContain(
          'Hexagon flash attention only supports',
        );
      });

      it('should handle all quantized types with auto on Metal', () => {
        const quantizedTypes = [
          CacheType.Q8_0,
          CacheType.Q5_1,
          CacheType.Q5_0,
          CacheType.Q4_1,
          CacheType.Q4_0,
          CacheType.IQ4_NL,
        ];

        quantizedTypes.forEach(cacheType => {
          const result = isCacheTypeVSafe(cacheType, 'auto', 'metal');
          expect(result.safe).toBe(true);
        });
      });
    });
  });

  describe('isCacheTypeKSafe', () => {
    it('should always return safe for any combination', () => {
      const cacheTypes = [
        CacheType.F16,
        CacheType.F32,
        CacheType.Q8_0,
        CacheType.Q4_0,
        CacheType.IQ4_NL,
      ];
      const flashAttnTypes: FlashAttnType[] = ['auto', 'on', 'off'];
      const backends: BackendType[] = [
        'metal',
        'opencl',
        'cpu',
        'hexagon',
        'blas',
      ];

      cacheTypes.forEach(cacheType => {
        flashAttnTypes.forEach(flashAttn => {
          backends.forEach(backend => {
            const result = isCacheTypeKSafe(cacheType, flashAttn, backend);
            expect(result.safe).toBe(true);
          });
        });
      });
    });
  });

  describe('getAllowedCacheTypeVOptions', () => {
    it('should disable quantized options when flash_attn=off', () => {
      const options = getAllowedCacheTypeVOptions('off', 'metal');
      const f16Option = options.find(o => o.value === CacheType.F16);
      const f32Option = options.find(o => o.value === CacheType.F32);
      const q8Option = options.find(o => o.value === CacheType.Q8_0);
      const q4Option = options.find(o => o.value === CacheType.Q4_0);

      expect(f16Option?.disabled).toBe(false);
      expect(f32Option?.disabled).toBe(false);
      expect(q8Option?.disabled).toBe(true);
      expect(q4Option?.disabled).toBe(true);
    });

    it('should enable all options for Metal with flash_attn=on', () => {
      const options = getAllowedCacheTypeVOptions('on', 'metal');

      options.forEach(option => {
        expect(option.disabled).toBe(false);
      });
    });

    it('should allow only F16/BF16/F32/Q8_0/Q4_0 V options for OpenCL with flash_attn=on', () => {
      const options = getAllowedCacheTypeVOptions('on', 'opencl');
      const f16Option = options.find(o => o.value === CacheType.F16);
      const q8Option = options.find(o => o.value === CacheType.Q8_0);
      const q4Option = options.find(o => o.value === CacheType.Q4_0);
      const q5Option = options.find(o => o.value === CacheType.Q5_0);

      expect(f16Option?.disabled).toBe(false);
      expect(q8Option?.disabled).toBe(false);
      expect(q4Option?.disabled).toBe(false);
      expect(q5Option?.disabled).toBe(true);
      expect(q5Option?.reason).toContain(
        'OpenCL flash attention only supports',
      );
    });

    it('should allow only F16/BF16/F32/Q8_0/Q4_0 V options for OpenCL with flash_attn=auto', () => {
      const options = getAllowedCacheTypeVOptions('auto', 'opencl');
      const f16Option = options.find(o => o.value === CacheType.F16);
      const q8Option = options.find(o => o.value === CacheType.Q8_0);
      const q4Option = options.find(o => o.value === CacheType.Q4_0);
      const iq4Option = options.find(o => o.value === CacheType.IQ4_NL);

      expect(f16Option?.disabled).toBe(false);
      expect(q8Option?.disabled).toBe(false);
      expect(q4Option?.disabled).toBe(false);
      expect(iq4Option?.disabled).toBe(true);
      expect(iq4Option?.reason).toContain(
        'OpenCL flash attention only supports',
      );
    });

    it('should enable all options for CPU with flash_attn=auto', () => {
      const options = getAllowedCacheTypeVOptions('auto', 'cpu');

      options.forEach(option => {
        expect(option.disabled).toBe(false);
      });
    });

    it('should allow only F16/BF16/F32/Q8_0 V options for Hexagon with flash_attn=auto', () => {
      const options = getAllowedCacheTypeVOptions('auto', 'hexagon');
      const f16Option = options.find(o => o.value === CacheType.F16);
      const q8Option = options.find(o => o.value === CacheType.Q8_0);
      const q4Option = options.find(o => o.value === CacheType.Q4_0);

      expect(f16Option?.disabled).toBe(false);
      expect(q8Option?.disabled).toBe(false);
      expect(q4Option?.disabled).toBe(true);
      expect(q4Option?.reason).toContain(
        'Hexagon flash attention only supports',
      );
    });
  });

  describe('getAllowedCacheTypeKOptions', () => {
    it('should never disable any options', () => {
      const flashAttnTypes: FlashAttnType[] = ['auto', 'on', 'off'];
      const backends: BackendType[] = [
        'metal',
        'opencl',
        'cpu',
        'hexagon',
        'blas',
      ];

      flashAttnTypes.forEach(flashAttn => {
        backends.forEach(backend => {
          const options = getAllowedCacheTypeKOptions(flashAttn, backend);
          options.forEach(option => {
            expect(option.disabled).toBe(false);
          });
        });
      });
    });

    it('should return all cache type options', () => {
      const options = getAllowedCacheTypeKOptions('auto', 'metal');

      expect(options.length).toBeGreaterThan(0);
      expect(options.some(o => o.value === CacheType.F16)).toBe(true);
      expect(options.some(o => o.value === CacheType.BF16)).toBe(true);
      expect(options.some(o => o.value === CacheType.F32)).toBe(true);
      expect(options.some(o => o.value === CacheType.Q8_0)).toBe(true);
      expect(options.some(o => o.value === CacheType.Q4_0)).toBe(true);
      expect(
        getAllowedCacheTypeVOptions('off', 'vulkan').find(
          o => o.value === CacheType.BF16,
        )?.disabled,
      ).toBe(false);
    });
  });

  describe('Platform-specific safe configurations', () => {
    describe('iOS Metal GPU', () => {
      const testConfigs = [
        {
          name: 'Default',
          flashAttn: 'auto' as FlashAttnType,
          cacheK: CacheType.F16,
          cacheV: CacheType.F16,
        },
        {
          name: 'Memory Optimized',
          flashAttn: 'auto' as FlashAttnType,
          cacheK: CacheType.Q8_0,
          cacheV: CacheType.Q8_0,
        },
        {
          name: 'Max Quality',
          flashAttn: 'auto' as FlashAttnType,
          cacheK: CacheType.F32,
          cacheV: CacheType.F32,
        },
        {
          name: 'FA Disabled',
          flashAttn: 'off' as FlashAttnType,
          cacheK: CacheType.Q8_0,
          cacheV: CacheType.F16,
        },
      ];

      testConfigs.forEach(({name, flashAttn, cacheK, cacheV}) => {
        it(`should validate ${name} configuration as safe`, () => {
          const kResult = isCacheTypeKSafe(cacheK, flashAttn, 'metal');
          const vResult = isCacheTypeVSafe(cacheV, flashAttn, 'metal');

          expect(kResult.safe).toBe(true);
          expect(vResult.safe).toBe(true);
        });
      });
    });

    describe('Android OpenCL GPU', () => {
      it('should validate Recommended configuration as safe', () => {
        const kResult = isCacheTypeKSafe(CacheType.F16, 'off', 'opencl');
        const vResult = isCacheTypeVSafe(CacheType.F16, 'off', 'opencl');

        expect(kResult.safe).toBe(true);
        expect(vResult.safe).toBe(true);
      });

      it('should validate K Optimized configuration as safe', () => {
        const kResult = isCacheTypeKSafe(CacheType.Q8_0, 'off', 'opencl');
        const vResult = isCacheTypeVSafe(CacheType.F16, 'off', 'opencl');

        expect(kResult.safe).toBe(true);
        expect(vResult.safe).toBe(true);
      });

      it('should validate Bad Config (quantized V with off) as unsafe', () => {
        const vResult = isCacheTypeVSafe(CacheType.Q8_0, 'off', 'opencl');
        expect(vResult.safe).toBe(false);
      });

      it('should validate Q8_0 and Q4_0 V with auto as safe', () => {
        expect(isCacheTypeVSafe(CacheType.Q8_0, 'auto', 'opencl').safe).toBe(
          true,
        );
        expect(isCacheTypeVSafe(CacheType.Q4_0, 'auto', 'opencl').safe).toBe(
          true,
        );
      });

      it('should validate unsupported quantized V with auto as unsafe', () => {
        expect(isCacheTypeVSafe(CacheType.Q5_0, 'auto', 'opencl').safe).toBe(
          false,
        );
      });
    });

    describe('Android Hexagon HTP', () => {
      it('should validate Conservative configuration as safe', () => {
        const kResult = isCacheTypeKSafe(CacheType.F16, 'off', 'hexagon');
        const vResult = isCacheTypeVSafe(CacheType.F16, 'off', 'hexagon');

        expect(kResult.safe).toBe(true);
        expect(vResult.safe).toBe(true);
      });

      it('should validate K Optimized configuration as safe', () => {
        const kResult = isCacheTypeKSafe(CacheType.Q8_0, 'off', 'hexagon');
        const vResult = isCacheTypeVSafe(CacheType.F16, 'off', 'hexagon');

        expect(kResult.safe).toBe(true);
        expect(vResult.safe).toBe(true);
      });

      it('should validate Q8_0 V with auto as safe and Q4_0 V as unsafe', () => {
        expect(isCacheTypeVSafe(CacheType.Q8_0, 'auto', 'hexagon').safe).toBe(
          true,
        );
        expect(isCacheTypeVSafe(CacheType.Q4_0, 'auto', 'hexagon').safe).toBe(
          false,
        );
      });
    });

    describe('Android CPU Fallback', () => {
      const testConfigs = [
        {
          name: 'Default',
          flashAttn: 'auto' as FlashAttnType,
          cacheK: CacheType.F16,
          cacheV: CacheType.F16,
        },
        {
          name: 'Memory Optimized',
          flashAttn: 'auto' as FlashAttnType,
          cacheK: CacheType.Q8_0,
          cacheV: CacheType.Q8_0,
        },
      ];

      testConfigs.forEach(({name, flashAttn, cacheK, cacheV}) => {
        it(`should validate ${name} configuration as safe`, () => {
          const kResult = isCacheTypeKSafe(cacheK, flashAttn, 'cpu');
          const vResult = isCacheTypeVSafe(cacheV, flashAttn, 'cpu');

          expect(kResult.safe).toBe(true);
          expect(vResult.safe).toBe(true);
        });
      });
    });
  });
});
