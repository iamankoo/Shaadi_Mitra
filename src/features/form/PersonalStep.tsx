/** Step 1 — Personal Details. Reads and writes the single BiodataDocument in the store. */
import { ageFromDob } from '../../utils/age';
import { format } from '../../i18n';
import {
  LIMITS,
  PERSONAL_ORDER,
  oldestDobIso,
  todayIso,
  validatePersonal,
} from '../../state/formValidation';
import { biodata, setChoice, strings, updatePersonal } from '../../state/store';
import { ChoiceWithOther, GenderField, HeightField, TextField } from './fields';
import { PhotoSlot } from './PhotoSlot';
import { useStepForm } from './useStepForm';

export function PersonalStep({ onContinue }: { onContinue: () => void }) {
  const t = strings.value;
  const p = biodata.value.personal;
  const form = useStepForm(() => validatePersonal(biodata.peek().personal), PERSONAL_ORDER);
  const age = ageFromDob(p.dateOfBirth);

  return (
    <form
      ref={form.root}
      class="step-form"
      noValidate
      aria-labelledby="step-heading"
      onSubmit={(e) => {
        e.preventDefault();
        if (form.attempt()) onContinue();
      }}
    >
      <h2 id="step-heading" class="step-form__title" tabIndex={-1}>
        {t.form.personalTitle}
      </h2>
      <p class="step-form__note">{t.form.optionalNote}</p>

      <div class="form-grid">
        <TextField
          id="name"
          label={t.form.labels.name}
          value={p.name}
          placeholder={t.form.namePlaceholder}
          autoComplete="name"
          autoCapitalize="words"
          maxLength={LIMITS.name}
          error={form.shown('name')}
          onValue={(v) => updatePersonal('name', v)}
          onBlur={form.onBlur('name')}
        />

        <GenderField value={p.gender} error={form.shown('gender')} onValue={(v) => updatePersonal('gender', v)} onBlur={form.onBlur('gender')} />

        <TextField
          id="dateOfBirth"
          type="date"
          label={t.form.labels.dateOfBirth}
          hint={t.form.hints.dateOfBirth}
          value={p.dateOfBirth}
          autoComplete="bday"
          min={oldestDobIso()}
          max={todayIso()}
          error={form.shown('dateOfBirth')}
          onValue={(v) => updatePersonal('dateOfBirth', v)}
          onBlur={form.onBlur('dateOfBirth')}
        />

        {/* Age is derived from the date of birth and never stored or edited. */}
        <div class="field" data-field="age">
          <span id="age-label" class="field__label">
            {t.form.labels.age}
          </span>
          <output id="age" class="field__static" for="dateOfBirth" aria-labelledby="age-label" data-testid="derived-age">
            {age === null ? <span class="field__static-empty">{t.form.ageEmpty}</span> : format(t.biodata.ageYears, { age })}
          </output>
        </div>

        <ChoiceWithOther
          id="religion"
          group="religions"
          label={t.form.labels.religion}
          otherLabel={t.form.religionOther}
          value={p.religion}
          source={p.religionChoice}
          maxLength={LIMITS.other}
          error={form.shown('religion')}
          onChoose={(v, source) => setChoice('religion', v, source)}
          onBlur={form.onBlur('religion')}
        />

        <HeightField
          feet={p.height.feet}
          inches={p.height.inches}
          error={form.shown('height')}
          onBlur={form.onBlur('height')}
          // Picking feet starts inches at 0 (printed without inches); clearing feet clears both.
          onFeet={(feet) => updatePersonal('height', { feet, inches: feet === null ? null : (p.height.inches ?? 0) })}
          onInches={(inches) => updatePersonal('height', { feet: p.height.feet, inches })}
        />

        <ChoiceWithOther
          id="complexion"
          group="complexions"
          label={t.form.labels.complexion}
          otherLabel={t.form.complexionOther}
          optional
          value={p.complexion}
          source={p.complexionChoice}
          maxLength={LIMITS.other}
          error={form.shown('complexion')}
          onChoose={(v, source) => setChoice('complexion', v, source)}
          onBlur={form.onBlur('complexion')}
        />

        <TextField
          id="education"
          label={t.form.labels.education}
          value={p.education}
          placeholder={t.form.educationPlaceholder}
          maxLength={LIMITS.education}
          error={form.shown('education')}
          onValue={(v) => updatePersonal('education', v)}
          onBlur={form.onBlur('education')}
        />

        <TextField
          id="occupation"
          label={t.form.labels.occupation}
          optional
          value={p.occupation}
          placeholder={t.form.occupationPlaceholder}
          maxLength={LIMITS.occupation}
          error={form.shown('occupation')}
          onValue={(v) => updatePersonal('occupation', v)}
          onBlur={form.onBlur('occupation')}
        />

        <TextField
          id="contactNumber"
          type="tel"
          inputMode="tel"
          label={t.form.labels.contactNumber}
          hint={t.form.hints.contactNumber}
          value={p.contactNumber}
          placeholder={t.form.contactPlaceholder}
          autoComplete="tel"
          maxLength={LIMITS.phone}
          error={form.shown('contactNumber')}
          onValue={(v) => updatePersonal('contactNumber', v)}
          onBlur={form.onBlur('contactNumber')}
        />

        <PhotoSlot />
      </div>

      <div class="step-form__actions">
        <button type="submit" class="btn btn--primary btn--large">
          {t.form.continue}
        </button>
      </div>
    </form>
  );
}
