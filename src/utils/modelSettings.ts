import {CompletionParams} from './completionTypes';
import {defaultCompletionParams} from './completionSettingsVersions';

export const LEGACY_QUANTIZATION_WARNINGS = [
  'Q4_0_4_8',
  'Q4_0_4_4',
  'Q4_0_8_8',
];

export const isLegacyQuantization = (filename: string): boolean => {
  return LEGACY_QUANTIZATION_WARNINGS.some(q =>
    filename.toLowerCase().includes(q.toLowerCase()),
  );
};

export type ValidationRule =
  | {type: 'numeric'; min?: number; max?: number; required?: boolean}
  | {type: 'array'; required?: boolean}
  | {type: 'boolean'; required?: boolean}
  | {type: 'string'; required?: boolean}
  | {type: 'json'; required?: boolean};

export interface CompletionParamMetadata {
  validation: ValidationRule;
  defaultValue: number | boolean | string | string[] | null | undefined;
  step?: number;
}

export const COMPLETION_PARAMS_METADATA: Partial<
  Record<keyof CompletionParams, CompletionParamMetadata>
> = {
  n_threads: {
    // Optional per-completion thread override; falls back to context n_threads when unset
    validation: {type: 'numeric', min: 1, max: 64, required: false},
    defaultValue: defaultCompletionParams.n_threads,
    step: 1,
  },
  n_prev: {
    validation: {type: 'numeric', min: 1, max: 16384, required: false},
    defaultValue: defaultCompletionParams.n_prev,
    step: 1,
  },
  n_predict: {
    validation: {type: 'numeric', min: -1, required: true},
    defaultValue: defaultCompletionParams.n_predict,
  },
  n_min_predict: {
    validation: {type: 'numeric', min: -1, required: false},
    defaultValue: defaultCompletionParams.n_min_predict,
    step: 1,
  },
  n_keep: {
    validation: {type: 'numeric', min: -1, required: false},
    defaultValue: defaultCompletionParams.n_keep,
    step: 1,
  },
  temperature: {
    validation: {type: 'numeric', min: 0, max: 2, required: true},
    defaultValue: defaultCompletionParams.temperature,
    step: 0.01,
  },
  dynatemp_range: {
    validation: {type: 'numeric', min: 0, max: 2, required: false},
    defaultValue: defaultCompletionParams.dynatemp_range,
    step: 0.01,
  },
  dynatemp_exponent: {
    validation: {type: 'numeric', min: 0, max: 5, required: false},
    defaultValue: defaultCompletionParams.dynatemp_exponent,
    step: 0.05,
  },
  top_k: {
    validation: {type: 'numeric', min: 1, max: 128, required: true},
    defaultValue: defaultCompletionParams.top_k,
    step: 1,
  },
  top_p: {
    validation: {type: 'numeric', min: 0, max: 1, required: true},
    defaultValue: defaultCompletionParams.top_p,
    step: 0.01,
  },
  min_p: {
    validation: {type: 'numeric', min: 0, max: 1, required: true},
    defaultValue: defaultCompletionParams.min_p,
    step: 0.01,
  },
  top_n_sigma: {
    validation: {type: 'numeric', min: -1, max: 10, required: false},
    defaultValue: defaultCompletionParams.top_n_sigma,
    step: 0.1,
  },
  adaptive_target: {
    validation: {type: 'numeric', min: -1, max: 1, required: false},
    defaultValue: defaultCompletionParams.adaptive_target,
    step: 0.01,
  },
  adaptive_decay: {
    validation: {type: 'numeric', min: 0, max: 0.99, required: false},
    defaultValue: defaultCompletionParams.adaptive_decay,
    step: 0.01,
  },
  min_keep: {
    validation: {type: 'numeric', min: 0, max: 100, required: false},
    defaultValue: defaultCompletionParams.min_keep,
    step: 1,
  },
  xtc_threshold: {
    validation: {type: 'numeric', min: 0, max: 1, required: true},
    defaultValue: defaultCompletionParams.xtc_threshold,
    step: 0.01,
  },
  xtc_probability: {
    validation: {type: 'numeric', min: 0, max: 1, required: true},
    defaultValue: defaultCompletionParams.xtc_probability,
    step: 0.01,
  },
  typical_p: {
    validation: {type: 'numeric', min: 0, max: 2, required: true},
    defaultValue: defaultCompletionParams.typical_p,
    step: 0.01,
  },
  penalty_last_n: {
    validation: {type: 'numeric', min: 0, max: 256, required: true},
    defaultValue: defaultCompletionParams.penalty_last_n,
    step: 1,
  },
  penalty_repeat: {
    validation: {type: 'numeric', min: 0, max: 2, required: true},
    defaultValue: defaultCompletionParams.penalty_repeat,
    step: 0.01,
  },
  penalty_freq: {
    validation: {type: 'numeric', min: 0, max: 2, required: true},
    defaultValue: defaultCompletionParams.penalty_freq,
    step: 0.01,
  },
  penalty_present: {
    validation: {type: 'numeric', min: 0, max: 2, required: true},
    defaultValue: defaultCompletionParams.penalty_present,
    step: 0.01,
  },
  dry_multiplier: {
    validation: {type: 'numeric', min: 0, max: 5, required: false},
    defaultValue: defaultCompletionParams.dry_multiplier,
    step: 0.05,
  },
  dry_base: {
    validation: {type: 'numeric', min: 1, max: 4, required: false},
    defaultValue: defaultCompletionParams.dry_base,
    step: 0.05,
  },
  dry_allowed_length: {
    validation: {type: 'numeric', min: 0, max: 32, required: false},
    defaultValue: defaultCompletionParams.dry_allowed_length,
    step: 1,
  },
  dry_penalty_last_n: {
    validation: {type: 'numeric', min: -1, max: 4096, required: false},
    defaultValue: defaultCompletionParams.dry_penalty_last_n,
    step: 1,
  },
  dry_sequence_breakers: {
    validation: {type: 'array', required: false},
    defaultValue: defaultCompletionParams.dry_sequence_breakers,
  },
  mirostat: {
    validation: {type: 'numeric', min: 0, max: 2, required: true},
    defaultValue: defaultCompletionParams.mirostat,
  },
  mirostat_tau: {
    validation: {type: 'numeric', min: 0, max: 10, required: true},
    defaultValue: defaultCompletionParams.mirostat_tau,
    step: 1,
  },
  mirostat_eta: {
    validation: {type: 'numeric', min: 0, max: 1, required: true},
    defaultValue: defaultCompletionParams.mirostat_eta,
    step: 0.01,
  },
  seed: {
    validation: {
      type: 'numeric',
      min: -1,
      max: Number.MAX_SAFE_INTEGER,
      required: true,
    },
    defaultValue: defaultCompletionParams.seed,
  },
  n_probs: {
    validation: {type: 'numeric', min: 0, max: 100, required: true},
    defaultValue: defaultCompletionParams.n_probs,
  },
  post_sampling_probs: {
    validation: {type: 'boolean', required: false},
    defaultValue: defaultCompletionParams.post_sampling_probs,
  },
  ignore_eos: {
    validation: {type: 'boolean', required: false},
    defaultValue: defaultCompletionParams.ignore_eos,
  },
  backend_sampling: {
    validation: {type: 'boolean', required: false},
    defaultValue: defaultCompletionParams.backend_sampling,
  },
  stop: {
    validation: {type: 'array', required: false},
    defaultValue: defaultCompletionParams.stop,
  },
  include_thinking_in_context: {
    validation: {type: 'boolean', required: false},
    defaultValue: defaultCompletionParams.include_thinking_in_context,
  },
  jinja: {
    validation: {type: 'boolean', required: false},
    defaultValue: defaultCompletionParams.jinja,
  },
  enable_thinking: {
    validation: {type: 'boolean', required: false},
    defaultValue: defaultCompletionParams.enable_thinking,
  },
  thinking_forced_open: {
    validation: {type: 'boolean', required: false},
    defaultValue: defaultCompletionParams.thinking_forced_open,
  },
  thinking_budget_tokens: {
    validation: {type: 'numeric', min: -1, required: false},
    defaultValue: defaultCompletionParams.thinking_budget_tokens,
    step: 1,
  },
  thinking_budget_message: {
    validation: {type: 'string', required: false},
    defaultValue: defaultCompletionParams.thinking_budget_message,
  },
  reasoning_format: {
    validation: {type: 'string', required: false},
    defaultValue: defaultCompletionParams.reasoning_format,
  },
  samplers: {
    validation: {type: 'string', required: false},
    defaultValue: defaultCompletionParams.samplers as string | undefined,
  },
  grammar: {
    validation: {type: 'string', required: false},
    defaultValue: defaultCompletionParams.grammar,
  },
  json_schema: {
    validation: {type: 'json', required: false},
    defaultValue: defaultCompletionParams.json_schema,
  },
  grammar_lazy: {
    validation: {type: 'boolean', required: false},
    defaultValue: defaultCompletionParams.grammar_lazy,
  },
  logit_bias: {
    validation: {type: 'json', required: false},
    defaultValue: defaultCompletionParams.logit_bias as string | undefined,
  },
};

// Validation helpers
export const validateNumericField = (
  value: string | number,
  rule: ValidationRule,
): {isValid: boolean; errorMessage?: string} => {
  if (rule.type === 'json') {
    if (
      value === undefined ||
      value === null ||
      (typeof value === 'string' && value.trim() === '')
    ) {
      return {
        isValid: !rule.required,
        errorMessage: rule.required ? 'This field is required' : undefined,
      };
    }
    if (typeof value !== 'string') {
      return {isValid: true};
    }
    try {
      JSON.parse(value);
      return {isValid: true};
    } catch {
      return {isValid: false, errorMessage: 'Please enter valid JSON'};
    }
  }

  if (rule.type !== 'numeric') {
    return {isValid: true};
  }

  if (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '')
  ) {
    return {
      isValid: !rule.required,
      errorMessage: rule.required ? 'This field is required' : undefined,
    };
  }

  const trimmed = typeof value === 'string' ? value.trim() : value;

  if (typeof trimmed === 'string' && !/^-?\d*\.?\d*$/.test(trimmed)) {
    return {isValid: false, errorMessage: 'Please enter a valid number'};
  }

  const numValue = typeof trimmed === 'string' ? Number(trimmed) : trimmed;

  if (!Number.isFinite(numValue)) {
    return {
      isValid: false,
      errorMessage: 'Please enter a valid number',
    };
  }

  const aboveMin = rule.min === undefined || numValue >= rule.min;
  const belowMax = rule.max === undefined || numValue <= rule.max;
  const isValid = aboveMin && belowMax;

  let errorMessage: string | undefined;
  if (!isValid) {
    if (rule.min !== undefined && rule.max !== undefined) {
      errorMessage = `Value must be between ${rule.min} and ${rule.max}`;
    } else if (rule.min !== undefined) {
      errorMessage = `Value must be at least ${rule.min}`;
    } else if (rule.max !== undefined) {
      errorMessage = `Value must be at most ${rule.max}`;
    }
  }
  return {isValid, errorMessage};
};

export const validateCompletionSettings = (
  settings: Partial<CompletionParams>,
): {
  isValid: boolean;
  errors: Record<string, string>;
} => {
  const errors: Record<string, string> = {};

  Object.entries(COMPLETION_PARAMS_METADATA).forEach(([key, metadata]) => {
    if (key in settings && metadata) {
      const result = validateNumericField(settings[key], metadata.validation);
      if (!result.isValid && result.errorMessage) {
        errors[key] = result.errorMessage;
      }
    }
  });

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};
