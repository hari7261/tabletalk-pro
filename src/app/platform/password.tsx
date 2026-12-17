"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
export function PasswordFields({ current = false }: { current?: boolean }) {
  const [visible, show] = useState(false);
  return (
    <>
      {current && (
        <label>
          Current password
          <input
            name="current"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
      )}
      <label>
        New password
        <input
          name="password"
          minLength={12}
          maxLength={72}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
        />
      </label>
      <label>
        Confirm new password
        <input
          name="confirm"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
        />
      </label>
      <div className="tools">
        <button
          type="button"
          className="light"
          aria-pressed={visible}
          onClick={() => show(!visible)}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          {visible ? "Hide" : "Show"} password
        </button>
        <small>At least 12 characters</small>
      </div>
    </>
  );
}
export function OwnerLogin() {
  const [newUser, choose] = useState(true);
  return (
    <>
      <h2>Owner login</h2>
      <label>
        Account
        <select
          value={newUser ? "new" : "existing"}
          onChange={(e) => choose(e.target.value === "new")}
        >
          <option value="new">Create new login</option>
          <option value="existing">Use existing verified owner</option>
        </select>
      </label>
      <label>
        Owner email
        <input required type="email" name="email" autoComplete="off" />
      </label>
      {newUser && (
        <>
          <PasswordFields />
          <p>
            Check the email before creating this account. It can sign in
            immediately. Share the credentials privately. You won’t be able to
            view the password later.
          </p>
        </>
      )}
    </>
  );
}
