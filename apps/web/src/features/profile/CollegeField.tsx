import { useState } from 'react';
import { Combobox } from '~/components/ui/Combobox';
import { TextField } from '~/components/ui/Field';
import { isListedCollege, searchColleges } from '~/lib/colleges';
import styles from './ProfileForm.module.css';

export const OTHER_COLLEGE = 'Other: my college isn’t listed';

/**
 * College, picked from the list of colleges. Anyone whose college is missing picks "Other"
 * and types its name. A college saved before the list existed opens as "Other" with its name.
 */
export function CollegeField({
  value,
  onChange,
  error,
  required,
}: {
  value: string;
  onChange: (college: string) => void;
  error?: string | undefined;
  required?: boolean;
}) {
  const [other, setOther] = useState(() => value.trim() !== '' && !isListedCollege(value));
  return (
    <div className={styles.college}>
      <Combobox
        label="College"
        value={other ? OTHER_COLLEGE : value}
        onChange={(picked) => {
          const isOther = picked === OTHER_COLLEGE;
          setOther(isOther);
          onChange(isOther ? (isListedCollege(value) ? '' : value) : picked);
        }}
        search={searchColleges}
        extra={OTHER_COLLEGE}
        placeholder="Search for your college"
        noMatches="No college matches. Pick Other to type it."
        error={other ? undefined : error}
        required={required}
      />
      {other && (
        <TextField
          label="Your college’s name"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
          }}
          error={error}
          required={required}
          maxLength={100}
          autoFocus
        />
      )}
    </div>
  );
}
