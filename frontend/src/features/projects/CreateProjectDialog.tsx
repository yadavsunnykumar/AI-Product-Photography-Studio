import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { fieldClasses, Input } from '@/components/ui/input'
import { dashboardKey } from '@/features/dashboard/use-dashboard'
import { errorMessage } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { projectService } from './project-service'
import { projectSchema, type ProjectValues } from './schema'
import { CATEGORIES } from './types'

export function CreateProjectDialog() {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: { name: '', category: 'clothing', description: '' },
  })
  const create = useMutation({
    mutationFn: (values: ProjectValues) =>
      projectService.create({ ...values, description: values.description.trim() || null }),
    onSuccess: async (project) => {
      await queryClient.invalidateQueries({ queryKey: dashboardKey })
      onOpenChange(false)
      await navigate(`/projects/${project.id}`)
    },
  })

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (!next) {
      reset()
      create.reset()
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>
        <Button>
          <Plus aria-hidden /> New project
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40" />
        <Dialog.Content className="fixed top-1/2 left-1/2 max-h-[90vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold">New project</Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground">
            Group the photos for one product or collection.
          </Dialog.Description>
          <Dialog.Close asChild>
            <Button variant="ghost" size="sm" className="absolute top-4 right-4" aria-label="Close">
              <X aria-hidden />
            </Button>
          </Dialog.Close>
          <form
            noValidate
            className="mt-4 space-y-4"
            onSubmit={handleSubmit((values) => create.mutate(values))}
          >
            <FormField label="Project name" error={errors.name?.message}>
              {(props) => <Input {...props} {...register('name')} />}
            </FormField>
            <FormField label="Category">
              {(props) => (
                <select {...props} className={cn(fieldClasses, 'h-10')} {...register('category')}>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            <FormField label="Description (optional)" error={errors.description?.message}>
              {(props) => (
                <textarea
                  {...props}
                  rows={3}
                  className={cn(fieldClasses, 'py-2')}
                  {...register('description')}
                />
              )}
            </FormField>
            {create.isError && (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage(create.error)}
              </p>
            )}
            <Button className="w-full" disabled={create.isPending}>
              {create.isPending ? 'Creating…' : 'Create project'}
            </Button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
