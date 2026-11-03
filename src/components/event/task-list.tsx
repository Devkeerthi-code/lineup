"use client";

import { Check, Trash2 } from "lucide-react";
import { startTransition, useActionState, useOptimistic, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { addTaskAction, assignTaskAction, deleteTaskAction, toggleTaskAction } from "@/server/actions/teams";

export type TaskView = { id: string; title: string; done: boolean; assigneeId: string | null };
export type Assignee = { id: string; name: string };

export function TaskList({ eventId, tasks, assignees }: { eventId: string; tasks: TaskView[]; assignees: Assignee[] }) {
  const [state, dispatch, pending] = useActionState(addTaskAction.bind(null, eventId), null);
  const canAssign = assignees.length > 1;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    startTransition(async () => {
      await dispatch(data);
      form.reset();
      form.querySelector<HTMLInputElement>("input[name=title]")?.focus();
    });
  }

  const done = tasks.filter((t) => t.done).length;

  return (
    <div className="flex flex-col gap-3">
      {tasks.length > 0 && (
        <p className="text-xs text-text-3">
          {done} of {tasks.length} done
        </p>
      )}
      <ul className="flex flex-col divide-y divide-border">
        {tasks.map((t) => (
          <TaskItem key={t.id} task={t} assignees={assignees} canAssign={canAssign} />
        ))}
      </ul>
      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row">
        <Input name="title" placeholder="Add a task, e.g. Make the pitch deck" aria-label="New task" maxLength={200} required className="flex-1" />
        {canAssign && (
          <select name="assigneeId" aria-label="Assign to" className="field-input sm:w-40" defaultValue="">
            <option value="">Unassigned</option>
            {assignees.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
        <Button type="submit" pending={pending} pendingLabel="Adding…">
          Add
        </Button>
      </form>
      {state && !state.ok && <p className="text-xs text-danger">{state.error}</p>}
    </div>
  );
}

function TaskItem({ task, assignees, canAssign }: { task: TaskView; assignees: Assignee[]; canAssign: boolean }) {
  const [done, setDone] = useOptimistic(task.done);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, optimistic?: () => void) =>
    start(async () => {
      optimistic?.();
      const result = await fn().catch(() => null);
      if (!result) toast.error("Couldn't save. Check your connection.");
      else if (!result.ok) toast.error(result.error ?? "Couldn't save.");
    });

  return (
    <li className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Mark "${task.title}" as done`}
        onClick={() => run(() => toggleTaskAction(task.id, !done), () => setDone(!done))}
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-sm border transition-colors duration-150",
          done ? "border-accent bg-accent text-accent-fg" : "border-border-strong bg-surface hover:border-text-3",
        )}
      >
        {done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
      </button>
      <span className={cn("min-w-0 flex-1 text-sm", done && "text-text-3 line-through")}>{task.title}</span>
      {canAssign ? (
        <select
          aria-label={`Assignee for "${task.title}"`}
          className="h-8 max-w-32 truncate rounded-md border border-transparent bg-transparent px-1.5 text-xs text-text-2 hover:border-border-strong"
          value={task.assigneeId ?? ""}
          disabled={pending}
          onChange={(e) => run(() => assignTaskAction(task.id, e.target.value))}
        >
          <option value="">Unassigned</option>
          {assignees.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      ) : null}
      <button
        type="button"
        aria-label={`Delete "${task.title}"`}
        disabled={pending}
        onClick={() => run(() => deleteTaskAction(task.id))}
        className="grid size-8 shrink-0 place-items-center rounded-md text-text-3 hover:bg-surface-2 hover:text-danger"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </li>
  );
}
