#!/bin/bash

# Run patch-package first
npx patch-package --error-on-fail || exit 1

# Populate ggml-vulkan and Vulkan-Headers for Android Vulkan builds
./scripts/setup-llama-vulkan.sh || exit 1
