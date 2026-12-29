import {TouchableOpacity, View} from 'react-native';
import React from 'react';

import {InputSlider} from '../InputSlider';
import {List, Text, Switch, SegmentedButtons} from 'react-native-paper';

import {TextInput} from '..';

import {useTheme} from '../../hooks';

import {createStyles} from './styles';

import {L10nContext} from '../../utils';
import {t} from '../../locales';
import {
  COMPLETION_PARAMS_METADATA,
  validateNumericField,
} from '../../utils/modelSettings';
import {CompletionParams} from '../../utils/completionTypes';
import {
  SAMPLER_PARAMS,
  SamplerParam,
  Samplers,
} from '../../utils/samplerParams';
import {serverDefaultState, stepOf} from './serverDefaultState';

const displayNameOf = (name: string): string =>
  name.toUpperCase().replace(/_/g, ' ');

const isSamplerParam = (name: string): name is SamplerParam =>
  (SAMPLER_PARAMS as readonly string[]).includes(name);

interface Props {
  settings: CompletionParams;
  onChange: (name: string, value: any) => void;
  disabled?: boolean;
  serverDefaults?: Samplers;
}

export const CompletionSettings: React.FC<Props> = ({
  settings,
  onChange,
  disabled = false,
  serverDefaults,
}) => {
  const theme = useTheme();
  const styles = createStyles(theme);
  const l10n = React.useContext(L10nContext);
  const [expanded, setExpanded] = React.useState({
    samplers: false,
    dry: false,
    limits: false,
    reasoning: false,
    grammar: false,
  });

  const toggleSection = (key: keyof typeof expanded) => {
    setExpanded(prev => ({...prev, [key]: !prev[key]}));
  };

  const renderServerDefault = (name: SamplerParam) => {
    if (!serverDefaults) {
      return null;
    }
    const row = serverDefaultState(
      name,
      Number(settings[name]),
      serverDefaults[name],
    );
    const copy = l10n.components.completionSettings;
    const caption = (text: string) => (
      <Text
        variant="labelSmall"
        style={styles.serverDefault}
        testID={`${name}-server-default`}>
        {text}
      </Text>
    );
    switch (row.kind) {
      case 'none':
        return null;
      case 'omitted':
        return caption(
          row.shown === undefined
            ? copy.usingServerDefaultUnreported
            : t(copy.usingServerDefault, {value: String(row.shown)}),
        );
      case 'matches':
        return caption(copy.serverDefault);
      case 'reset':
        return (
          <TouchableOpacity
            onPress={() => onChange(name, row.resetTo)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={t(copy.resetToServerDefaultAccessibilityLabel, {
              name: displayNameOf(name),
              value: String(row.shown),
            })}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
            style={styles.serverDefaultResetTarget}
            testID={`${name}-server-default-reset`}>
            <Text
              variant="labelSmall"
              style={
                disabled
                  ? styles.serverDefaultResetDisabled
                  : styles.serverDefaultReset
              }>
              {t(copy.resetToServerDefault, {value: String(row.shown)})}
            </Text>
          </TouchableOpacity>
        );
    }
  };

  const renderSlider = ({name}: {name: SamplerParam}) => {
    const metadata = COMPLETION_PARAMS_METADATA[name];
    const range =
      metadata?.validation.type === 'numeric' ? metadata.validation : undefined;
    const step = stepOf(name);
    const rawValue = settings[name];
    const numericValue =
      typeof rawValue === 'number'
        ? rawValue
        : ((metadata?.defaultValue as number | undefined) ?? 0);

    return (
      <View style={styles.settingItem}>
        <InputSlider
          testID={`${name}-slider`}
          label={displayNameOf(name)}
          labelVariant="labelSmall"
          description={l10n.completionParams[name]}
          value={numericValue}
          onValueChange={value => onChange(name, value)}
          min={range?.min}
          max={range?.max}
          step={step}
          precision={Number.isInteger(step) ? 0 : 2}
          debounceMs={300} // Enable debouncing for sliders
          disabled={disabled}
        />
        {renderServerDefault(name)}
      </View>
    );
  };

  const renderIntegerInput = ({name}: {name: keyof CompletionParams}) => {
    const metadata = COMPLETION_PARAMS_METADATA[name];
    if (!metadata) {
      return null;
    }

    const value = settings[name]?.toString() ?? '';
    const validation = validateNumericField(value, metadata.validation);
    const showDefault = isSamplerParam(String(name)) && name !== 'seed';

    return (
      <View style={styles.settingItem}>
        <Text variant="labelSmall" style={styles.settingLabel}>
          {displayNameOf(String(name))}
        </Text>
        <Text style={styles.description}>
          {l10n.completionParams[String(name)]}
        </Text>
        <TextInput
          value={value}
          onChangeText={
            disabled ? () => {} : _value => onChange(String(name), _value)
          }
          keyboardType="numeric"
          error={!validation.isValid}
          helperText={validation.errorMessage}
          editable={!disabled}
          testID={`${String(name)}-input`}
        />
        {showDefault && renderServerDefault(name as SamplerParam)}
      </View>
    );
  };

  const renderTextInput = ({
    name,
    placeholder,
    multiline = false,
    validateJson = false,
  }: {
    name: keyof CompletionParams;
    placeholder?: string;
    multiline?: boolean;
    validateJson?: boolean;
  }) => {
    const raw = settings[name];
    const value =
      typeof raw === 'string'
        ? raw
        : Array.isArray(raw)
          ? JSON.stringify(raw)
          : '';
    const metadata = COMPLETION_PARAMS_METADATA[name];
    const validation =
      validateJson && metadata
        ? validateNumericField(value, metadata.validation)
        : {isValid: true};

    return (
      <View style={styles.settingItem}>
        <Text variant="labelSmall" style={styles.settingLabel}>
          {displayNameOf(String(name))}
        </Text>
        <Text style={styles.description}>
          {l10n.completionParams[String(name)]}
        </Text>
        <TextInput
          value={value}
          placeholder={placeholder}
          multiline={multiline}
          style={multiline ? styles.multilineInput : undefined}
          onChangeText={
            disabled ? () => {} : _value => onChange(String(name), _value)
          }
          error={!validation.isValid}
          helperText={validation.errorMessage}
          editable={!disabled}
          testID={`${String(name)}-input`}
        />
      </View>
    );
  };

  const renderSwitch = (name: string) => {
    // Convert snake_case to UPPER CASE with spaces for display
    const displayName = name.toUpperCase().replace(/_/g, ' ');
    const fallback = COMPLETION_PARAMS_METADATA[name as keyof CompletionParams]
      ?.defaultValue as boolean | undefined;

    return (
      <View style={styles.settingItem}>
        <View style={styles.switchHeader}>
          <Text variant="labelSmall" style={styles.settingLabel}>
            {displayName}
          </Text>
          <Switch
            value={Boolean(settings[name] ?? fallback ?? false)}
            onValueChange={disabled ? () => {} : value => onChange(name, value)}
            disabled={disabled}
            testID={`${name}-switch`}
          />
        </View>
        <Text style={styles.description}>{l10n.completionParams[name]}</Text>
      </View>
    );
  };

  const renderMirostatSelector = () => {
    const description = l10n.completionParams.mirostat;

    return (
      <View style={styles.settingItem}>
        <Text style={styles.settingLabel}>Mirostat</Text>
        {description && <Text style={styles.description}>{description}</Text>}
        <SegmentedButtons
          value={(settings.mirostat ?? 0).toString()}
          onValueChange={
            disabled
              ? () => {} // No-op function when disabled
              : value => onChange('mirostat', parseInt(value, 10))
          }
          density="high"
          buttons={[
            {
              value: '0',
              label: 'Off',
            },
            {
              value: '1',
              label: 'v1',
            },
            {
              value: '2',
              label: 'v2',
            },
          ]}
          style={styles.segmentedButtons}
        />
        {renderServerDefault('mirostat')}
      </View>
    );
  };

  const renderReasoningFormatSelector = () => (
    <View style={styles.settingItem}>
      <Text variant="labelSmall" style={styles.settingLabel}>
        {displayNameOf('reasoning_format')}
      </Text>
      <Text style={styles.description}>
        {l10n.completionParams.reasoning_format}
      </Text>
      <SegmentedButtons
        value={settings.reasoning_format ?? 'auto'}
        onValueChange={
          disabled ? () => {} : value => onChange('reasoning_format', value)
        }
        density="high"
        buttons={[
          {value: 'auto', label: 'Auto'},
          {value: 'none', label: 'None'},
          {value: 'deepseek', label: 'DeepSeek'},
        ]}
        style={styles.segmentedButtons}
      />
    </View>
  );

  const isUnlimited = settings.n_predict === -1;

  const renderNPredictField = () => {
    const metadata = COMPLETION_PARAMS_METADATA.n_predict;
    const value = settings.n_predict?.toString() ?? '';
    const validation = metadata
      ? validateNumericField(value, metadata.validation)
      : {isValid: true};

    return (
      <View style={styles.settingItem}>
        <Text variant="labelSmall" style={styles.settingLabel}>
          N PREDICT
        </Text>
        <Text style={styles.description}>
          {l10n.completionParams.n_predict}
        </Text>
        <SegmentedButtons
          value={isUnlimited ? 'unlimited' : 'custom'}
          onValueChange={
            disabled
              ? () => {}
              : selected =>
                  onChange('n_predict', selected === 'unlimited' ? -1 : 1024)
          }
          density="high"
          buttons={[
            {
              value: 'unlimited',
              label: 'Unlimited',
              testID: 'n_predict-unlimited-btn',
            },
            {
              value: 'custom',
              label: 'Custom',
              testID: 'n_predict-custom-btn',
            },
          ]}
          style={styles.segmentedButtons}
        />
        {!isUnlimited && (
          <TextInput
            value={value}
            onChangeText={
              disabled ? () => {} : _value => onChange('n_predict', _value)
            }
            keyboardType="numeric"
            error={!validation.isValid}
            helperText={validation.errorMessage}
            editable={!disabled}
            testID="n_predict-input"
          />
        )}
        {renderServerDefault('n_predict')}
      </View>
    );
  };

  const csCopy = l10n.components.completionSettings;

  return (
    <View style={styles.container} testID="completion-settings">
      {renderNPredictField()}
      {renderSwitch('include_thinking_in_context')}
      {renderSlider({name: 'temperature'})}
      {renderSlider({name: 'top_k'})}
      {renderSlider({name: 'top_p'})}
      {renderSlider({name: 'min_p'})}
      {renderSlider({name: 'xtc_threshold'})}
      {renderSlider({name: 'xtc_probability'})}
      {renderSlider({name: 'typical_p'})}
      {renderSlider({name: 'penalty_last_n'})}
      {renderSlider({name: 'penalty_repeat'})}
      {renderSlider({name: 'penalty_freq'})}
      {renderSlider({name: 'penalty_present'})}
      {renderMirostatSelector()}
      {(settings.mirostat ?? 0) > 0 && (
        <>
          {renderSlider({name: 'mirostat_tau'})}
          {renderSlider({name: 'mirostat_eta'})}
        </>
      )}
      {renderIntegerInput({name: 'seed'})}
      {renderSwitch('jinja')}

      <List.Accordion
        testID="advanced-samplers-accordion"
        title={csCopy.sections.advancedSamplers}
        titleStyle={styles.accordionTitle}
        style={styles.accordion}
        expanded={expanded.samplers}
        onPress={() => toggleSection('samplers')}>
        <View style={styles.accordionContent}>
          {renderSlider({name: 'dynatemp_range'})}
          {renderSlider({name: 'dynatemp_exponent'})}
          {renderSlider({name: 'top_n_sigma'})}
          {renderSlider({name: 'adaptive_target'})}
          {renderSlider({name: 'adaptive_decay'})}
          {renderIntegerInput({name: 'min_keep'})}
          {renderTextInput({
            name: 'samplers',
            placeholder: csCopy.placeholders.samplers,
          })}
          {renderSwitch('backend_sampling')}
        </View>
      </List.Accordion>

      <List.Accordion
        testID="dry-penalty-accordion"
        title={csCopy.sections.dryPenalty}
        titleStyle={styles.accordionTitle}
        style={styles.accordion}
        expanded={expanded.dry}
        onPress={() => toggleSection('dry')}>
        <View style={styles.accordionContent}>
          {renderSlider({name: 'dry_multiplier'})}
          {renderSlider({name: 'dry_base'})}
          {renderSlider({name: 'dry_allowed_length'})}
          {renderIntegerInput({name: 'dry_penalty_last_n'})}
          {renderTextInput({
            name: 'dry_sequence_breakers',
            placeholder: '["\\n", ":", "\\"", "*"]',
          })}
        </View>
      </List.Accordion>

      <List.Accordion
        testID="limits-probs-accordion"
        title={csCopy.sections.limitsProbs}
        titleStyle={styles.accordionTitle}
        style={styles.accordion}
        expanded={expanded.limits}
        onPress={() => toggleSection('limits')}>
        <View style={styles.accordionContent}>
          {renderIntegerInput({name: 'n_min_predict'})}
          {renderIntegerInput({name: 'n_keep'})}
          {renderIntegerInput({name: 'n_probs'})}
          {renderSwitch('post_sampling_probs')}
          {renderSwitch('ignore_eos')}
          {renderIntegerInput({name: 'n_prev'})}
          {renderIntegerInput({name: 'n_threads'})}
        </View>
      </List.Accordion>

      <List.Accordion
        testID="reasoning-control-accordion"
        title={csCopy.sections.reasoningControl}
        titleStyle={styles.accordionTitle}
        style={styles.accordion}
        expanded={expanded.reasoning}
        onPress={() => toggleSection('reasoning')}>
        <View style={styles.accordionContent}>
          {renderSwitch('enable_thinking')}
          {renderSwitch('thinking_forced_open')}
          {renderReasoningFormatSelector()}
          {renderIntegerInput({name: 'thinking_budget_tokens'})}
          {renderTextInput({
            name: 'thinking_budget_message',
            placeholder: csCopy.placeholders.thinkingBudgetMessage,
          })}
        </View>
      </List.Accordion>

      <List.Accordion
        testID="grammar-schema-accordion"
        title={csCopy.sections.grammarSchema}
        titleStyle={styles.accordionTitle}
        style={styles.accordion}
        expanded={expanded.grammar}
        onPress={() => toggleSection('grammar')}>
        <View style={styles.accordionContent}>
          {renderTextInput({
            name: 'grammar',
            placeholder: csCopy.placeholders.grammar,
            multiline: true,
          })}
          {renderTextInput({
            name: 'json_schema',
            placeholder: '{"type": "object"}',
            multiline: true,
            validateJson: true,
          })}
          {renderSwitch('grammar_lazy')}
          {renderTextInput({
            name: 'logit_bias',
            placeholder: '[[15043, 1.0]]',
            multiline: true,
            validateJson: true,
          })}
        </View>
      </List.Accordion>
    </View>
  );
};
