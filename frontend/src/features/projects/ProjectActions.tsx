import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm'
import { FormField } from '@/components/ui/form-field'
import { fieldClasses, Input } from '@/components/ui/input'
import { errorMessage } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { projectService } from './project-service'
import type { Project } from './types'

export function ProjectActions({
  project,
  onDeleted,
}: {
  project: Project
  onDeleted?: () => void
}) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description ?? '')

  const update = useMutation({
    mutationFn: () =>
      projectService.update(project.id, {
        name: name.trim(),
        description: description.trim() || null,
      }),
    onSuccess: async () => {
      setOpen(false)
      await queryClient.invalidateQueries()
    },
  })
  const remove = useMutation({
    mutationFn: () => projectService.remove(project.id),
    onSuccess: async () => {
      onDeleted?.()
      queryClient.removeQueries({ queryKey: ['project', project.id] })
      await queryClient.invalidateQueries()
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (name.trim()) update.mutate()
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1">
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          setName(project.name)
          setDescription(project.description ?? '')
          update.reset()
        }}
      >
        <Dialog.Trigger asChild>
          <Button variant="ghost" size="sm" aria-label={`Edit ${project.name}`}>
            <Pencil aria-hidden /> Edit
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed top-1/2 left-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border bg-card p-6 shadow-xl"
          >
            <Dialog.Title className="text-lg font-semibold">Edit project</Dialog.Title>
            <form className="mt-4 space-y-4" onSubmit={submit}>
              <FormField label="Project name">
                {(props) => (
                  <Input
                    {...props}
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                )}
              </FormField>
              <FormField label="Description (optional)">
                {(props) => (
                  <textarea
                    {...props}
                    rows={3}
                    maxLength={2000}
                    className={cn(fieldClasses, 'py-2')}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                )}
              </FormField>
              {update.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {errorMessage(update.error)}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Dialog.Close asChild>
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Dialog.Close>
                <Button disabled={update.isPending}>Save</Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <ConfirmDialog
        title="Delete this project?"
        description={`${project.name}, its photos and all generated images will be permanently removed.`}
        action="Delete project"
        onConfirm={() => remove.mutate()}
      >
        <Button
          variant="ghost"
          size="sm"
          disabled={remove.isPending}
          aria-label={`Delete project ${project.name}`}
        >
          <Trash2 aria-hidden /> Delete
        </Button>
      </ConfirmDialog>
      {remove.isError && (
        <p role="alert" className="text-xs text-destructive">
          {errorMessage(remove.error)}
        </p>
      )}
    </div>
  )
}
