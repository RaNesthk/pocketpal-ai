import React, {useContext, useEffect, useState} from 'react';
import {View} from 'react-native';
import {observer} from 'mobx-react-lite';
import {Button, List, SegmentedButtons, Switch, Text} from 'react-native-paper';
import {
  errorCodes,
  isErrorWithCode,
  pick,
  types,
} from '@react-native-documents/picker';

import {Divider, TextInput} from '../../components';
import {modelStore} from '../../store';
import {L10nContext} from '../../utils';
import type {ContextInitParams} from '../../utils/types';
import type {createStyles} from './styles';

type Styles = ReturnType<typeof createStyles>;

interface OptionalNumberRowProps {
  label: string;
  description: string;
  value: number | undefined;
  placeholder: string;
  integer?: boolean;
  testID: string;
  resetVersion: number;
  styles: Styles;
  onChange: (value: number | undefined) => void;
}

const OptionalNumberRow: React.FC<OptionalNumberRowProps> = ({
  label,
  description,
  value,
  placeholder,
  integer = false,
  testID,
  resetVersion,
  styles,
  onChange,
}) => {
  const [text, setText] = useState(value !== undefined ? String(value) : '');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    setText(value !== undefined ? String(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetVersion]);

  useEffect(() => {
    if (!focused) {
      setText(value !== undefined ? String(value) : '');
    }
  }, [value, focused]);

  const handleChangeText = (raw: string) => {
    setText(raw);
    const trimmed = raw.trim();
    if (trimmed === '') {
      onChange(undefined);
      return;
    }
    const pattern = integer ? /^-?\d+$/ : /^-?\d*\.?\d+$/;
    if (!pattern.test(trimmed)) {
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      onChange(integer ? Math.trunc(parsed) : parsed);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    setText(value !== undefined ? String(value) : '');
  };

  return (
    <View style={styles.settingItemContainer}>
      <Text variant="titleMedium" style={styles.textLabel}>
        {label}
      </Text>
      <Text variant="labelSmall" style={styles.textDescription}>
        {description}
      </Text>
      <TextInput
        testID={testID}
        style={styles.textInput}
        keyboardType={integer ? 'number-pad' : 'numeric'}
        value={text}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={handleBlur}
        onChangeText={handleChangeText}
      />
    </View>
  );
};

interface SwitchRowProps {
  label: string;
  description: string;
  value: boolean;
  testID: string;
  styles: Styles;
  onValueChange: (value: boolean) => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  value,
  testID,
  styles,
  onValueChange,
}) => (
  <View style={styles.settingItemContainer}>
    <View style={styles.switchContainer}>
      <View style={styles.textContainer}>
        <Text variant="titleMedium" style={styles.textLabel}>
          {label}
        </Text>
        <Text variant="labelSmall" style={styles.textDescription}>
          {description}
        </Text>
      </View>
      <Switch
        testID={testID}
        value={value}
        accessibilityLabel={label}
        onValueChange={onValueChange}
      />
    </View>
  </View>
);

export const LlamaCppAdvancedParams: React.FC<{styles: Styles}> = observer(
  ({styles}) => {
    const l10n = useContext(L10nContext);
    const [expanded, setExpanded] = useState(false);
    const [resetVersion, setResetVersion] = useState(0);
    const cip = modelStore.contextInitParams;
    const p = l10n.settings.llamaCppParams;

    const setParam = <K extends keyof ContextInitParams>(
      key: K,
      value: ContextInitParams[K],
    ) => {
      modelStore.setContextInitParam(key, value);
    };

    const handlePickLora = async () => {
      try {
        const res = await pick({type: [types.allFiles]});
        const uri = res[0]?.uri;
        if (uri) {
          setParam('lora', uri);
        }
      } catch (err) {
        if (
          isErrorWithCode(err) &&
          err.code === errorCodes.OPERATION_CANCELED
        ) {
          return;
        }
        console.warn('Failed to pick LoRA adapter:', err);
      }
    };

    const handleReset = () => {
      modelStore.resetAdvancedContextParams();
      setResetVersion(v => v + 1);
    };

    const poolingValue = cip.pooling_type ?? 'auto';

    return (
      <List.Accordion
        testID="all-llamacpp-params-accordion"
        title={l10n.settings.allLlamaCppParams}
        titleStyle={styles.accordionTitle}
        style={styles.advancedAccordion}
        expanded={expanded}
        onPress={() => setExpanded(prev => !prev)}>
        <View style={styles.advancedSettingsContent}>
          {/* CPU & Threading */}
          <Text variant="titleSmall" style={styles.textLabel}>
            {p.sections.cpuThreading}
          </Text>
          <OptionalNumberRow
            testID="n-threads-batch-input"
            label={p.nThreadsBatch}
            description={p.nThreadsBatchDescription}
            value={cip.n_threads_batch}
            placeholder="-1"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('n_threads_batch', v)}
          />
          <View style={styles.settingItemContainer}>
            <Text variant="titleMedium" style={styles.textLabel}>
              {p.cpuMask}
            </Text>
            <Text variant="labelSmall" style={styles.textDescription}>
              {p.cpuMaskDescription}
            </Text>
            <TextInput
              testID="cpu-mask-input"
              style={styles.textInput}
              value={cip.cpu_mask ?? ''}
              placeholder="0-3"
              onChangeText={v => setParam('cpu_mask', v || undefined)}
            />
          </View>
          <SwitchRow
            testID="cpu-strict-switch"
            label={p.cpuStrict}
            description={p.cpuStrictDescription}
            value={cip.cpu_strict ?? false}
            styles={styles}
            onValueChange={v => setParam('cpu_strict', v)}
          />
          <Divider />

          {/* GPU, Offload & MoE */}
          <Text variant="titleSmall" style={styles.textLabel}>
            {p.sections.gpuOffload}
          </Text>
          <SwitchRow
            testID="no-kv-offload-switch"
            label={p.noKvOffload}
            description={p.noKvOffloadDescription}
            value={cip.no_kv_offload ?? false}
            styles={styles}
            onValueChange={v => setParam('no_kv_offload', v)}
          />
          <SwitchRow
            testID="no-op-offload-switch"
            label={p.noOpOffload}
            description={p.noOpOffloadDescription}
            value={cip.no_op_offload ?? false}
            styles={styles}
            onValueChange={v => setParam('no_op_offload', v)}
          />
          <SwitchRow
            testID="no-host-switch"
            label={p.noHost}
            description={p.noHostDescription}
            value={cip.no_host ?? false}
            styles={styles}
            onValueChange={v => setParam('no_host', v)}
          />
          <OptionalNumberRow
            testID="n-cpu-moe-input"
            label={p.nCpuMoe}
            description={p.nCpuMoeDescription}
            value={cip.n_cpu_moe}
            placeholder="0"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('n_cpu_moe', v)}
          />
          <View style={styles.settingItemContainer}>
            <Text variant="titleMedium" style={styles.textLabel}>
              {p.splitMode}
            </Text>
            <Text variant="labelSmall" style={styles.textDescription}>
              {p.splitModeDescription}
            </Text>
            <SegmentedButtons
              value={cip.split_mode ?? 'default'}
              onValueChange={v =>
                setParam(
                  'split_mode',
                  v === 'default' ? undefined : (v as 'none' | 'layer' | 'row'),
                )
              }
              density="high"
              style={styles.segmentedButtons}
              buttons={[
                {value: 'default', label: p.options.default},
                {value: 'none', label: p.options.none},
                {value: 'layer', label: p.options.layer},
                {value: 'row', label: p.options.row},
              ]}
            />
          </View>
          <OptionalNumberRow
            testID="main-gpu-input"
            label={p.mainGpu}
            description={p.mainGpuDescription}
            value={cip.main_gpu}
            placeholder="0"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('main_gpu', v)}
          />
          <Divider />

          {/* Context, KV & Memory */}
          <Text variant="titleSmall" style={styles.textLabel}>
            {p.sections.contextKvMemory}
          </Text>
          <SwitchRow
            testID="ctx-shift-switch"
            label={p.ctxShift}
            description={p.ctxShiftDescription}
            value={cip.ctx_shift ?? true}
            styles={styles}
            onValueChange={v => setParam('ctx_shift', v)}
          />
          <SwitchRow
            testID="swa-full-switch"
            label={p.swaFull}
            description={p.swaFullDescription}
            value={cip.swa_full ?? false}
            styles={styles}
            onValueChange={v => setParam('swa_full', v)}
          />
          <SwitchRow
            testID="kv-unified-switch"
            label={p.kvUnified}
            description={p.kvUnifiedDescription}
            value={cip.kv_unified ?? true}
            styles={styles}
            onValueChange={v => setParam('kv_unified', v)}
          />
          <OptionalNumberRow
            testID="n-parallel-input"
            label={p.nParallel}
            description={p.nParallelDescription}
            value={cip.n_parallel ?? 1}
            placeholder="1"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v =>
              setParam('n_parallel', v !== undefined ? Math.max(1, v) : 1)
            }
          />
          <View style={styles.settingItemContainer}>
            <Text variant="titleMedium" style={styles.textLabel}>
              {p.lazyMode}
            </Text>
            <Text variant="labelSmall" style={styles.textDescription}>
              {p.lazyModeDescription}
            </Text>
            <SegmentedButtons
              value={cip.lazy_mode ?? 'on'}
              onValueChange={v =>
                setParam('lazy_mode', v as 'on' | 'auto' | 'off')
              }
              density="high"
              style={styles.segmentedButtons}
              buttons={[
                {value: 'on', label: p.options.on},
                {value: 'auto', label: p.options.auto},
                {value: 'off', label: p.options.off},
              ]}
            />
          </View>
          <OptionalNumberRow
            testID="state-cache-budget-mb-input"
            label={p.stateCacheBudgetMb}
            description={p.stateCacheBudgetMbDescription}
            value={cip.state_cache_budget_mb}
            placeholder="auto"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('state_cache_budget_mb', v)}
          />
          <OptionalNumberRow
            testID="state-cache-max-checkpoints-input"
            label={p.stateCacheMaxCheckpoints}
            description={p.stateCacheMaxCheckpointsDescription}
            value={cip.state_cache_max_checkpoints}
            placeholder="8"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('state_cache_max_checkpoints', v)}
          />
          <OptionalNumberRow
            testID="n-cache-reuse-input"
            label={p.nCacheReuse}
            description={p.nCacheReuseDescription}
            value={cip.n_cache_reuse}
            placeholder="0"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('n_cache_reuse', v)}
          />
          <SwitchRow
            testID="warmup-switch"
            label={p.warmup}
            description={p.warmupDescription}
            value={cip.warmup ?? false}
            styles={styles}
            onValueChange={v => setParam('warmup', v)}
          />
          <SwitchRow
            testID="check-tensors-switch"
            label={p.checkTensors}
            description={p.checkTensorsDescription}
            value={cip.check_tensors ?? false}
            styles={styles}
            onValueChange={v => setParam('check_tensors', v)}
          />
          <Divider />

          {/* RoPE, YaRN & Group Attention */}
          <Text variant="titleSmall" style={styles.textLabel}>
            {p.sections.ropeYarn}
          </Text>
          <View style={styles.settingItemContainer}>
            <Text variant="titleMedium" style={styles.textLabel}>
              {p.ropeScalingType}
            </Text>
            <Text variant="labelSmall" style={styles.textDescription}>
              {p.ropeScalingTypeDescription}
            </Text>
            <SegmentedButtons
              value={cip.rope_scaling_type ?? 'unspecified'}
              onValueChange={v =>
                setParam(
                  'rope_scaling_type',
                  v as 'unspecified' | 'none' | 'linear' | 'yarn',
                )
              }
              density="high"
              style={styles.segmentedButtons}
              buttons={[
                {value: 'unspecified', label: p.options.auto},
                {value: 'none', label: p.options.none},
                {value: 'linear', label: p.options.linear},
                {value: 'yarn', label: p.options.yarn},
              ]}
            />
          </View>
          <OptionalNumberRow
            testID="rope-freq-base-input"
            label={p.ropeFreqBase}
            description={p.ropeFreqBaseDescription}
            value={cip.rope_freq_base}
            placeholder="0"
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('rope_freq_base', v)}
          />
          <OptionalNumberRow
            testID="rope-freq-scale-input"
            label={p.ropeFreqScale}
            description={p.ropeFreqScaleDescription}
            value={cip.rope_freq_scale}
            placeholder="0"
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('rope_freq_scale', v)}
          />
          <OptionalNumberRow
            testID="yarn-ext-factor-input"
            label={p.yarnExtFactor}
            description={p.yarnExtFactorDescription}
            value={cip.yarn_ext_factor}
            placeholder="-1"
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('yarn_ext_factor', v)}
          />
          <OptionalNumberRow
            testID="yarn-attn-factor-input"
            label={p.yarnAttnFactor}
            description={p.yarnAttnFactorDescription}
            value={cip.yarn_attn_factor}
            placeholder="1.0"
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('yarn_attn_factor', v)}
          />
          <OptionalNumberRow
            testID="yarn-beta-fast-input"
            label={p.yarnBetaFast}
            description={p.yarnBetaFastDescription}
            value={cip.yarn_beta_fast}
            placeholder="32.0"
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('yarn_beta_fast', v)}
          />
          <OptionalNumberRow
            testID="yarn-beta-slow-input"
            label={p.yarnBetaSlow}
            description={p.yarnBetaSlowDescription}
            value={cip.yarn_beta_slow}
            placeholder="1.0"
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('yarn_beta_slow', v)}
          />
          <OptionalNumberRow
            testID="yarn-orig-ctx-input"
            label={p.yarnOrigCtx}
            description={p.yarnOrigCtxDescription}
            value={cip.yarn_orig_ctx}
            placeholder="0"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('yarn_orig_ctx', v)}
          />
          <OptionalNumberRow
            testID="grp-attn-n-input"
            label={p.grpAttnN}
            description={p.grpAttnNDescription}
            value={cip.grp_attn_n}
            placeholder="1"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('grp_attn_n', v)}
          />
          <OptionalNumberRow
            testID="grp-attn-w-input"
            label={p.grpAttnW}
            description={p.grpAttnWDescription}
            value={cip.grp_attn_w}
            placeholder="512"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('grp_attn_w', v)}
          />
          <Divider />

          {/* LoRA Adapter */}
          <Text variant="titleSmall" style={styles.textLabel}>
            {p.sections.lora}
          </Text>
          <View style={styles.settingItemContainer}>
            <Text variant="titleMedium" style={styles.textLabel}>
              {p.loraPath}
            </Text>
            <Text variant="labelSmall" style={styles.textDescription}>
              {p.loraPathDescription}
            </Text>
            <TextInput
              testID="lora-path-input"
              style={styles.textInput}
              value={cip.lora ?? ''}
              placeholder="/path/to/adapter.gguf"
              onChangeText={v => setParam('lora', v || undefined)}
            />
            <View style={styles.tierActions}>
              <Button
                testID="pick-lora-btn"
                mode="outlined"
                onPress={handlePickLora}>
                {p.pickLora}
              </Button>
              {cip.lora ? (
                <Button
                  testID="clear-lora-btn"
                  mode="text"
                  onPress={() => {
                    setParam('lora', undefined);
                    setParam('lora_scaled', undefined);
                  }}>
                  {p.clearLora}
                </Button>
              ) : null}
            </View>
          </View>
          <OptionalNumberRow
            testID="lora-scaled-input"
            label={p.loraScaled}
            description={p.loraScaledDescription}
            value={cip.lora_scaled}
            placeholder="1.0"
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('lora_scaled', v)}
          />
          <Divider />

          {/* Embeddings & Attention */}
          <Text variant="titleSmall" style={styles.textLabel}>
            {p.sections.embeddingsAttention}
          </Text>
          <SwitchRow
            testID="embedding-switch"
            label={p.embedding}
            description={p.embeddingDescription}
            value={cip.embedding ?? false}
            styles={styles}
            onValueChange={v => setParam('embedding', v)}
          />
          <OptionalNumberRow
            testID="embd-normalize-input"
            label={p.embdNormalize}
            description={p.embdNormalizeDescription}
            value={cip.embd_normalize}
            placeholder="2"
            integer
            resetVersion={resetVersion}
            styles={styles}
            onChange={v => setParam('embd_normalize', v)}
          />
          <View style={styles.settingItemContainer}>
            <Text variant="titleMedium" style={styles.textLabel}>
              {p.poolingType}
            </Text>
            <Text variant="labelSmall" style={styles.textDescription}>
              {p.poolingTypeDescription}
            </Text>
            <SegmentedButtons
              value={poolingValue}
              onValueChange={v =>
                setParam(
                  'pooling_type',
                  v === 'auto'
                    ? undefined
                    : (v as 'none' | 'mean' | 'cls' | 'last' | 'rank'),
                )
              }
              density="high"
              style={styles.segmentedButtons}
              buttons={[
                {value: 'auto', label: p.options.auto},
                {value: 'none', label: p.options.none},
                {value: 'mean', label: p.options.mean},
                {value: 'cls', label: p.options.cls},
                {value: 'last', label: p.options.last},
                {value: 'rank', label: p.options.rank},
              ]}
            />
          </View>
          <View style={styles.settingItemContainer}>
            <Text variant="titleMedium" style={styles.textLabel}>
              {p.attentionType}
            </Text>
            <Text variant="labelSmall" style={styles.textDescription}>
              {p.attentionTypeDescription}
            </Text>
            <SegmentedButtons
              value={cip.attention_type ?? 'unspecified'}
              onValueChange={v =>
                setParam(
                  'attention_type',
                  v as 'unspecified' | 'causal' | 'non_causal',
                )
              }
              density="high"
              style={styles.segmentedButtons}
              buttons={[
                {value: 'unspecified', label: p.options.auto},
                {value: 'causal', label: p.options.causal},
                {value: 'non_causal', label: p.options.nonCausal},
              ]}
            />
          </View>
          <Divider />

          <Button
            testID="reset-advanced-llamacpp-params-btn"
            mode="outlined"
            onPress={handleReset}
            style={styles.advancedSettingsButton}>
            {p.resetAdvanced}
          </Button>
        </View>
      </List.Accordion>
    );
  },
);
