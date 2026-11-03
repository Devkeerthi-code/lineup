import { startTransition, type FormEvent } from "react";

/**
 * React 19 resets a form after its `action` runs, which wipes what the user
 * typed when the server returns a validation error. Submitting through
 * onSubmit keeps the inputs, and passes the clicked button's name/value along.
 */
export function submitWithoutReset(dispatch: (data: FormData) => void, after?: (form: HTMLFormElement) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const data = new FormData(form, submitter);
    startTransition(() => dispatch(data));
    after?.(form);
  };
}
