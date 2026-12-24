"use client";

import { useState } from "react";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { Button } from "@shohojdhara/atomix";
import { FormGroup, Input } from "@shohojdhara/atomix/forms";
import styles from "./AccountForm.module.css";

export default function PasswordField({ register = false, confirm = false, current = false, label: customLabel }: {
  register?: boolean;
  confirm?: boolean;
  current?: boolean;
  label?: string;
}) {
  const [visible, setVisible] = useState(false);
  const id = current ? "current_password" : confirm ? "password_confirmation" : "password";
  const label = current ? "Current password" : confirm ? "Confirm Password" : "Password";
  const Icon = visible ? EyeSlash : Eye;

  return (
    <FormGroup label={customLabel ?? label} htmlFor={id} required>
      <div className={styles.password}>
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={register ? "new-password" : "current-password"}
          placeholder={confirm ? "Repeat your password" : register ? "At least 8 characters" : "Enter your password"}
          minLength={register ? 8 : undefined}
          maxLength={register ? 255 : undefined}
          required
          fullWidth
        />
        <Button
          className={styles.reveal}
          type="button"
          variant="ghost"
          iconOnly
          icon={<Icon size={20} aria-hidden />}
          aria-label={`${visible ? "Hide" : "Show"} ${current ? "current password" : confirm ? "password confirmation" : "password"}`}
          onClick={() => setVisible(!visible)}
        />
      </div>
    </FormGroup>
  );
}
