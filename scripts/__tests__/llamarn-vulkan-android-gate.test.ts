import * as fs from 'fs';
import * as path from 'path';

const LLAMA_RN = path.join(__dirname, '..', '..', 'node_modules', 'llama.rn');
const RNLLAMA_JAVA = path.join(
  LLAMA_RN,
  'android',
  'src',
  'main',
  'java',
  'com',
  'rnllama',
  'RNLlama.java',
);
const RNLLAMA_CMAKE = path.join(
  LLAMA_RN,
  'android',
  'src',
  'main',
  'rnllama',
  'CMakeLists.txt',
);
const GGML_VULKAN_CPP = path.join(
  LLAMA_RN,
  'vendor',
  'llama.cpp',
  'ggml',
  'src',
  'ggml-vulkan',
  'ggml-vulkan.cpp',
);

describe('Android Vulkan integration gates', () => {
  it('checks API 28+ and Vulkan 1.2 feature version in RNLlama.java', () => {
    const java = fs.readFileSync(RNLLAMA_JAVA, 'utf-8');
    expect(java).toContain('private static boolean hasVulkan12(');
    expect(java).toContain('Build.VERSION.SDK_INT < 28');
    expect(java).toContain('FEATURE_VULKAN_HARDWARE_VERSION');
    expect(java).toContain('0x402000');
    expect(java).toContain('tryLoadLibrary("rnllama_jni_v8_2_dotprod_vulkan")');
  });

  it('includes GGML_USE_VULKAN in RNLLAMA_VARIANT_MACROS', () => {
    const cmake = fs.readFileSync(RNLLAMA_CMAKE, 'utf-8');
    const match = cmake.match(/set\(RNLLAMA_VARIANT_MACROS([\s\S]*?)\)/);
    expect(match).not.toBeNull();
    expect(match![1]).toMatch(/\bGGML_USE_VULKAN\b/);
  });

  it('guards ggml_vk_device_is_supported against pre-1.2 drivers when ggml-vulkan is present', () => {
    if (!fs.existsSync(GGML_VULKAN_CPP)) {
      return;
    }
    const vk = fs.readFileSync(GGML_VULKAN_CPP, 'utf-8');
    const start = vk.indexOf(
      'bool ggml_vk_device_is_supported(const vk::PhysicalDevice & vkdev)',
    );
    expect(start).toBeGreaterThan(-1);
    const fnBody = vk.slice(start, start + 1000);
    expect(fnBody).toContain(
      'vkdev.getProperties().apiVersion < VK_API_VERSION_1_2',
    );
    expect(fnBody).toContain(
      'VkPhysicalDeviceFeatures2 device_features2 = {};',
    );
    expect(fnBody).toContain(
      'VkPhysicalDeviceVulkan11Features vk11_features = {};',
    );
  });
});
