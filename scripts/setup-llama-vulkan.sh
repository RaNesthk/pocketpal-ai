#!/usr/bin/env bash
set -euo pipefail

if [ "${RNLLAMA_SKIP_VULKAN_SETUP:-0}" = "1" ]; then
    echo "Skipping llama.rn Vulkan setup (RNLLAMA_SKIP_VULKAN_SETUP=1)."
    exit 0
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LLAMA_RN_DIR="${REPO_ROOT}/node_modules/llama.rn"
VERSIONS_FILE="${LLAMA_RN_DIR}/vendor/VERSIONS"

if [ ! -f "$VERSIONS_FILE" ]; then
    echo "llama.rn vendor/VERSIONS not found at ${VERSIONS_FILE}; skipping Vulkan setup."
    exit 0
fi

LLAMA_CPP_COMMIT="$(grep -E '^LLAMA_CPP_COMMIT=' "$VERSIONS_FILE" | cut -d= -f2- | tr -d '[:space:]')"
if [ -z "$LLAMA_CPP_COMMIT" ]; then
    echo "Error: LLAMA_CPP_COMMIT not found in ${VERSIONS_FILE}" >&2
    exit 1
fi

LLAMA_CPP_REPO="$(grep -E '^LLAMA_CPP_REPO=' "$VERSIONS_FILE" | cut -d= -f2- | tr -d '[:space:]')"
if [ -z "$LLAMA_CPP_REPO" ]; then
    LLAMA_CPP_REPO="https://github.com/ggml-org/llama.cpp"
fi

VULKAN_DIR="${LLAMA_RN_DIR}/vendor/llama.cpp/ggml/src/ggml-vulkan"
VULKAN_CPP="${VULKAN_DIR}/ggml-vulkan.cpp"

if [ ! -f "$VULKAN_CPP" ]; then
    echo "Fetching ggml-vulkan from ${LLAMA_CPP_REPO} at ${LLAMA_CPP_COMMIT}..."
    TMP_DIR="$(mktemp -d)"
    trap 'rm -rf "$TMP_DIR"' EXIT

    git init -q "$TMP_DIR/llama.cpp"
    git -C "$TMP_DIR/llama.cpp" remote add origin "${LLAMA_CPP_REPO}.git"
    git -C "$TMP_DIR/llama.cpp" sparse-checkout init --cone
    git -C "$TMP_DIR/llama.cpp" sparse-checkout set ggml/src/ggml-vulkan
    git -C "$TMP_DIR/llama.cpp" fetch --depth 1 --filter=blob:none origin "$LLAMA_CPP_COMMIT"
    git -C "$TMP_DIR/llama.cpp" checkout -q FETCH_HEAD

    mkdir -p "$(dirname "$VULKAN_DIR")"
    rm -rf "$VULKAN_DIR"
    cp -R "$TMP_DIR/llama.cpp/ggml/src/ggml-vulkan" "$VULKAN_DIR"
    echo "Installed ggml-vulkan at ${VULKAN_DIR}."
else
    echo "ggml-vulkan already present at ${VULKAN_DIR}."
fi

# Apply Android Vulkan 1.2 driver guard idempotently.
# Android Vulkan loaders report 1.3 even on 1.1 drivers (older Mali, PowerVR),
# and ggml-vulkan queries Vulkan 1.2 feature structs during device init.
python3 - "$VULKAN_CPP" <<'PY'
import sys

path = sys.argv[1]
with open(path, 'r', encoding='utf-8') as f:
    src = f.read()

if 'vkdev.getProperties().apiVersion < VK_API_VERSION_1_2' in src:
    print('Vulkan 1.2 driver guard already applied.')
    sys.exit(0)

old = """bool ggml_vk_device_is_supported(const vk::PhysicalDevice & vkdev) {
    VkPhysicalDeviceFeatures2 device_features2;
    device_features2.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_FEATURES_2;

    VkPhysicalDeviceVulkan11Features vk11_features;"""

new = """bool ggml_vk_device_is_supported(const vk::PhysicalDevice & vkdev) {
    // The instance check only covers the loader. Android loaders report 1.3 while
    // many drivers (older Mali, PowerVR) are 1.1, and device setup below relies on
    // Vulkan 1.2 feature structs, so reject such devices instead of crashing later.
    if (vkdev.getProperties().apiVersion < VK_API_VERSION_1_2) {
        return false;
    }

    VkPhysicalDeviceFeatures2 device_features2 = {};
    device_features2.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_FEATURES_2;

    VkPhysicalDeviceVulkan11Features vk11_features = {};"""

if old not in src:
    print(f'Warning: Could not find expected ggml_vk_device_is_supported block in {path}', file=sys.stderr)
    sys.exit(1)

src = src.replace(old, new, 1)
with open(path, 'w', encoding='utf-8') as f:
    f.write(src)
print('Applied Vulkan 1.2 driver guard to ggml-vulkan.cpp.')
PY

VULKAN_HEADERS_DIR="${LLAMA_RN_DIR}/vendor/Vulkan-Headers"
VULKAN_HEADERS_TAG="v1.4.341"
if [ ! -f "${VULKAN_HEADERS_DIR}/include/vulkan/vulkan.hpp" ]; then
    echo "Cloning KhronosGroup/Vulkan-Headers (${VULKAN_HEADERS_TAG})..."
    mkdir -p "$(dirname "$VULKAN_HEADERS_DIR")"
    rm -rf "$VULKAN_HEADERS_DIR"
    git clone --depth 1 --branch "$VULKAN_HEADERS_TAG" https://github.com/KhronosGroup/Vulkan-Headers.git "$VULKAN_HEADERS_DIR"
    echo "Vulkan-Headers cloned successfully."
else
    echo "Vulkan-Headers already present at ${VULKAN_HEADERS_DIR}."
fi
