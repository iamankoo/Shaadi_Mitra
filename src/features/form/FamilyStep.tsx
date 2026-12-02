/** Step 2 — Family Details. Reads and writes the single BiodataDocument in the store. */
import { FAMILY_ORDER, LIMITS, toAsciiDigits, validateFamily } from '../../state/formValidation';
import { biodata, strings, updateFamily } from '../../state/store';
import { TextField } from './fields';
import { useStepForm } from './useStepForm';

/** Counts: ASCII digits only (a Hindi keyboard's ०–९ are converted), at most two. */
const cleanCount = (raw: string): string => toAsciiDigits(raw).replace(/\D/g, '').slice(0, 2);

export function FamilyStep({ onBack, onFinish }: { onBack: () => void; onFinish: () => void }) {
  const t = strings.value;
  const f = biodata.value.family;
  const form = useStepForm(() => validateFamily(biodata.peek().family), FAMILY_ORDER);

  return (
    <form
      ref={form.root}
      class="step-form"
      noValidate
      aria-labelledby="step-heading"
      onSubmit={(e) => {
        e.preventDefault();
        if (form.attempt()) onFinish();
      }}
    >
      <h2 id="step-heading" class="step-form__title" tabIndex={-1}>
        {t.form.familyTitle}
      </h2>
      <p class="step-form__note">{t.form.optionalNote}</p>

      <div class="form-grid">
        <TextField
          id="fatherName"
          label={t.form.labels.fatherName}
          value={f.fatherName}
          autoCapitalize="words"
          maxLength={LIMITS.name}
          error={form.shown('fatherName')}
          onValue={(v) => updateFamily('fatherName', v)}
          onBlur={form.onBlur('fatherName')}
        />
        <TextField
          id="fatherOccupation"
          label={t.form.labels.fatherOccupation}
          optional
          value={f.fatherOccupation}
          placeholder={t.form.parentOccupationPlaceholder}
          maxLength={LIMITS.occupation}
          error={form.shown('fatherOccupation')}
          onValue={(v) => updateFamily('fatherOccupation', v)}
          onBlur={form.onBlur('fatherOccupation')}
        />
        <TextField
          id="motherName"
          label={t.form.labels.motherName}
          value={f.motherName}
          autoCapitalize="words"
          maxLength={LIMITS.name}
          error={form.shown('motherName')}
          onValue={(v) => updateFamily('motherName', v)}
          onBlur={form.onBlur('motherName')}
        />
        <TextField
          id="motherOccupation"
          label={t.form.labels.motherOccupation}
          optional
          value={f.motherOccupation}
          placeholder={t.form.parentOccupationPlaceholder}
          maxLength={LIMITS.occupation}
          error={form.shown('motherOccupation')}
          onValue={(v) => updateFamily('motherOccupation', v)}
          onBlur={form.onBlur('motherOccupation')}
        />
        <TextField
          id="sisters"
          inputMode="numeric"
          label={t.form.labels.sisters}
          optional
          hint={t.form.hints.siblings}
          value={f.sisters}
          placeholder={t.form.siblingsPlaceholder}
          maxLength={2}
          sanitize={cleanCount}
          error={form.shown('sisters')}
          onValue={(v) => updateFamily('sisters', v)}
          onBlur={form.onBlur('sisters')}
        />
        <TextField
          id="brothers"
          inputMode="numeric"
          label={t.form.labels.brothers}
          optional
          hint={t.form.hints.siblings}
          value={f.brothers}
          placeholder={t.form.siblingsPlaceholder}
          maxLength={2}
          sanitize={cleanCount}
          error={form.shown('brothers')}
          onValue={(v) => updateFamily('brothers', v)}
          onBlur={form.onBlur('brothers')}
        />
        <TextField
          id="familyContactNumber"
          type="tel"
          inputMode="tel"
          label={t.form.labels.familyContactNumber}
          optional
          hint={t.form.hints.familyContactNumber}
          value={f.familyContactNumber}
          placeholder={t.form.contactPlaceholder}
          autoComplete="tel"
          maxLength={LIMITS.phone}
          wide
          error={form.shown('familyContactNumber')}
          onValue={(v) => updateFamily('familyContactNumber', v)}
          onBlur={form.onBlur('familyContactNumber')}
        />
        <TextField
          id="address"
          multiline
          wide
          label={t.form.labels.address}
          value={f.address}
          placeholder={t.form.addressPlaceholder}
          autoComplete="street-address"
          maxLength={LIMITS.address}
          error={form.shown('address')}
          onValue={(v) => updateFamily('address', v)}
          onBlur={form.onBlur('address')}
        />
      </div>

      <div class="step-form__actions">
        <button type="button" class="btn btn--ghost btn--large" onClick={onBack}>
          {t.form.back}
        </button>
        <button type="submit" class="btn btn--primary btn--large">
          {t.form.finish}
        </button>
      </div>
    </form>
  );
}
