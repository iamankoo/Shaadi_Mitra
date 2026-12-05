/**
 * Reusable, accessible form controls for the details form. Every control has a visible,
 * programmatically associated <label> (or <legend>); errors are linked with aria-describedby
 * and flagged with aria-invalid. Messages are keys of `dictionary.validation`, translated here,
 * so no English text can leak into the Hindi form.
 */
import type { ComponentChildren } from 'preact';
import type { ErrorKey } from '../../state/formValidation';
import { strings, uiLanguage } from '../../state/store';
import { OPTION_GROUPS, ambiguousPreset, optionLabel, presetOf, type OptionGroup } from './options';
import { format } from '../../i18n';
import type { ChoiceSource } from '../../state/schema';

type ValidationMessages = Record<string, string>;

/** Translates an error key. In "Other" mode, a missing value reads as a request to type. */
export function errorMessage(error: ErrorKey | null | undefined, otherMode = false): string {
  if (!error) return '';
  const messages = strings.value.validation as ValidationMessages;
  return otherMode && error === 'required' ? messages.otherRequired! : (messages[error] ?? '');
}

function describedBy(id: string, hint: string | undefined, error: string): string | undefined {
  const ids = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return ids || undefined;
}

function Optional() {
  return <span class="field__optional"> ({strings.value.form.optional})</span>;
}

function ErrorLine({ id, message }: { id: string; message: string }) {
  // Always rendered (stable id); empty and hidden while the field is valid.
  return (
    <p id={`${id}-error`} class="field__error" hidden={!message}>
      {message}
    </p>
  );
}

interface FieldShellProps {
  id: string;
  label: string;
  optional?: boolean | undefined;
  hint?: string | undefined;
  message: string;
  wide?: boolean | undefined;
  children: ComponentChildren;
}

function FieldShell({ id, label, optional, hint, message, wide, children }: FieldShellProps) {
  return (
    <div class={`field${wide ? ' field--wide' : ''}${message ? ' field--invalid' : ''}`} data-field={id}>
      <label for={id} class="field__label">
        {label}
        {optional && <Optional />}
      </label>
      {hint && (
        <p id={`${id}-hint`} class="field__hint">
          {hint}
        </p>
      )}
      {children}
      <ErrorLine id={id} message={message} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

export interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onValue: (value: string) => void;
  onBlur: () => void;
  error?: ErrorKey | null | undefined;
  hint?: string | undefined;
  optional?: boolean | undefined;
  placeholder?: string | undefined;
  type?: 'text' | 'tel' | 'date' | undefined;
  inputMode?: 'text' | 'tel' | 'numeric' | undefined;
  autoComplete?: string | undefined;
  autoCapitalize?: 'words' | 'sentences' | 'none' | undefined;
  maxLength?: number | undefined;
  min?: string | undefined;
  max?: string | undefined;
  multiline?: boolean | undefined;
  wide?: boolean | undefined;
  /** Lets numeric fields clean what was typed (the field then shows the cleaned text). */
  sanitize?: ((raw: string) => string) | undefined;
}

export function TextField(p: TextFieldProps) {
  const message = errorMessage(p.error);
  const common = {
    id: p.id,
    name: p.id,
    value: p.value,
    placeholder: p.placeholder,
    maxLength: p.maxLength,
    autoComplete: p.autoComplete ?? 'off',
    'aria-invalid': p.error ? 'true' : undefined,
    'aria-describedby': describedBy(p.id, p.hint, message),
    onBlur: p.onBlur,
    class: 'field__control',
  } as const;
  const onInput = (e: Event) => {
    const el = e.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    const next = p.sanitize ? p.sanitize(el.value) : el.value;
    if (next !== el.value) el.value = next;
    p.onValue(next);
  };
  return (
    <FieldShell id={p.id} label={p.label} optional={p.optional} hint={p.hint} message={message} wide={p.wide}>
      {p.multiline ? (
        <textarea {...common} rows={4} autoCapitalize={p.autoCapitalize ?? 'sentences'} onInput={onInput} />
      ) : (
        <input
          {...common}
          type={(p.type ?? 'text') as 'text'}
          inputMode={p.inputMode}
          autoCapitalize={p.autoCapitalize}
          min={p.min}
          max={p.max}
          onInput={onInput}
        />
      )}
    </FieldShell>
  );
}

// ---------------------------------------------------------------------------------------------

export function SelectBox({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  describedByIds,
  children,
  label,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  invalid?: boolean;
  describedByIds?: string | undefined;
  children: ComponentChildren;
  label?: string;
}) {
  return (
    <select
      id={id}
      name={id}
      class="field__control field__control--select"
      value={value}
      aria-label={label}
      aria-invalid={invalid ? 'true' : undefined}
      aria-describedby={describedByIds}
      onChange={(e) => onChange(e.currentTarget.value)}
      onBlur={onBlur}
    >
      {children}
    </select>
  );
}

const OTHER = '__other';

export interface ChoiceWithOtherProps {
  id: string;
  group: OptionGroup;
  label: string;
  otherLabel: string;
  /** The value kept in the document: a picked label or the typed text. */
  value: string;
  /** How the document says it was chosen (absent in older drafts). */
  source: ChoiceSource | undefined;
  onChoose: (value: string, source: ChoiceSource | undefined) => void;
  onBlur: () => void;
  error?: ErrorKey | null | undefined;
  optional?: boolean | undefined;
  maxLength: number;
}

/** A picker with an "Other" entry that reveals a free-text field (religion, complexion). */
export function ChoiceWithOther(p: ChoiceWithOtherProps) {
  const t = strings.value.form;
  const lang = uiLanguage.value;
  // Only a value picked from the list shows as that preset. Everything else — typed text, and
  // older values of unknown origin — shows under "Other", exactly as it will print.
  const preset = presetOf(p.group, p.value, p.source);
  const otherMode = p.source === 'custom' || (p.value.trim() !== '' && preset === null);
  const unknown = ambiguousPreset(p.group, p.value, p.source);
  const note = unknown ? format(t.legacyChoice, { option: optionLabel(p.group, unknown, lang) }) : '';
  const message = errorMessage(p.error, otherMode);
  const selectValue = otherMode ? OTHER : (preset ?? '');
  const otherId = `${p.id}-other`;

  return (
    <div class={`field${message ? ' field--invalid' : ''}`} data-field={p.id}>
      <label for={p.id} class="field__label">
        {p.label}
        {p.optional && <Optional />}
      </label>
      <SelectBox
        id={p.id}
        value={selectValue}
        invalid={!!p.error && !otherMode}
        describedByIds={describedBy(p.id, undefined, message)}
        onBlur={() => !otherMode && p.onBlur()}
        onChange={(v) => {
          if (v === OTHER) p.onChoose('', 'custom');
          else if (v === '') p.onChoose('', undefined);
          else p.onChoose(optionLabel(p.group, v, lang), 'preset');
        }}
      >
        <option value="">{t.selectPlaceholder}</option>
        {OPTION_GROUPS[p.group].map((id) => (
          <option key={id} value={id}>
            {optionLabel(p.group, id, lang)}
          </option>
        ))}
        <option value={OTHER}>{t.other}</option>
      </SelectBox>
      {otherMode && (
        <div class="field__other">
          <label for={otherId} class="field__label field__label--sub">
            {p.otherLabel}
          </label>
          <input
            id={otherId}
            name={otherId}
            type="text"
            class="field__control"
            value={p.value}
            maxLength={p.maxLength}
            autoComplete="off"
            aria-invalid={p.error ? 'true' : undefined}
            aria-describedby={[describedBy(p.id, undefined, message), note ? `${p.id}-saved` : ''].filter(Boolean).join(' ') || undefined}
            onInput={(e) => p.onChoose(e.currentTarget.value, 'custom')}
            onBlur={p.onBlur}
          />
          {note && (
            <p id={`${p.id}-saved`} class="field__hint" data-testid={`${p.id}-saved`}>
              {note}
            </p>
          )}
        </div>
      )}
      <ErrorLine id={p.id} message={message} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

/** Male / Female as a radio group inside a fieldset (keyboard: arrows move, Tab leaves). */
export function GenderField({
  value,
  onValue,
  onBlur,
  error,
}: {
  value: string;
  onValue: (v: 'male' | 'female') => void;
  onBlur: () => void;
  error?: ErrorKey | null | undefined;
}) {
  const t = strings.value.form;
  const message = errorMessage(error);
  const id = 'gender';
  return (
    <fieldset class={`field field--group${message ? ' field--invalid' : ''}`} data-field={id} aria-describedby={describedBy(id, undefined, message)}>
      <legend class="field__label">{t.labels.gender}</legend>
      <div class="choice-row">
        {(['male', 'female'] as const).map((g) => (
          <label key={g} class="choice" for={`gender-${g}`}>
            <input
              id={`gender-${g}`}
              type="radio"
              name="gender"
              value={g}
              checked={value === g}
              aria-invalid={error ? 'true' : undefined}
              onChange={() => onValue(g)}
              onBlur={onBlur}
            />
            <span>{g === 'male' ? t.genderMale : t.genderFemale}</span>
          </label>
        ))}
      </div>
      <ErrorLine id={id} message={message} />
    </fieldset>
  );
}

/** Height as two selects (feet, inches), grouped under one legend. */
export function HeightField({
  feet,
  inches,
  onFeet,
  onInches,
  onBlur,
  error,
}: {
  feet: number | null;
  inches: number | null;
  onFeet: (v: number | null) => void;
  onInches: (v: number | null) => void;
  onBlur: () => void;
  error?: ErrorKey | null | undefined;
}) {
  const t = strings.value.form;
  const message = errorMessage(error);
  const id = 'height';
  const by = describedBy(id, undefined, message);
  const parse = (v: string) => (v === '' ? null : Number(v));
  return (
    <fieldset class={`field field--group${message ? ' field--invalid' : ''}`} data-field={id} aria-describedby={by}>
      <legend class="field__label">{t.labels.height}</legend>
      <div class="height-row">
        <div class="height-row__part">
          <label for="height-feet" class="field__label field__label--sub">
            {t.heightFeet}
          </label>
          <SelectBox id="height-feet" value={feet === null ? '' : String(feet)} invalid={!!error} describedByIds={by} onBlur={onBlur} onChange={(v) => onFeet(parse(v))}>
            <option value="">{t.selectPlaceholder}</option>
            {[3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </SelectBox>
        </div>
        <div class="height-row__part">
          <label for="height-inches" class="field__label field__label--sub">
            {t.heightInches}
          </label>
          <SelectBox id="height-inches" value={inches === null ? '' : String(inches)} describedByIds={by} onBlur={onBlur} onChange={(v) => onInches(parse(v))}>
            <option value="">{t.selectPlaceholder}</option>
            {Array.from({ length: 12 }, (_, n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </SelectBox>
        </div>
      </div>
      <ErrorLine id={id} message={message} />
    </fieldset>
  );
}
